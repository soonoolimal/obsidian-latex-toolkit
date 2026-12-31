import type { EditorView } from '@codemirror/view';
import { apiVersion, debounce, MarkdownView, Notice, Plugin } from 'obsidian';
import { blockCss } from './core/display/block';
import { paletteCss } from './core/display/palette';
import { changesNote, makeTransform, type Transform } from './core/display/transform';
import { listCss } from './core/equations/candidates';
import { citationCss, flashCss, mayCite } from './core/equations/citations';
import { colorOf, colorsOf, DEFAULT_SETTINGS, readSettings, readWords, type Settings } from './core/settings';
import type { SnippetEntry } from './core/snippets/validate';
import { describeNodes, getCursorContext } from './editor/context';
import { formulaHighlight } from './editor/highlight/highlight';
import { HIDE_RESULT_CSS } from './editor/highlight/quote-marks';
import { snippetInput } from './editor/input';
import { measureBrackets } from './obsidian/bracket-size';
import { describeFormulas } from './obsidian/diagnostics';
import { MathJaxHook, redrawNotes } from './obsidian/mathjax';
import { CitationMarks, drawCitation } from './obsidian/equations/citations';
import { CitationSuggest } from './obsidian/equations/completion';
import { CitationPreview, markFormula } from './obsidian/equations/preview';
import { numberEquations } from './obsidian/equations/numbering';
import { runFormatCaptions } from './obsidian/captions';
import { isCssColor, type SettingsOwner, SettingsTab } from './obsidian/settings';
import { CustomCss } from './obsidian/custom-css';
import { SnippetsFile } from './obsidian/snippets-file';
import { statusBarExtension } from './obsidian/status-bar';

/** Time for typing a setting before the notes are drawn again. */
const REDRAW_DELAY_MS = 500;

/** How Obsidian draws a formula without the plugin. */
const unchanged: Transform = (tex) => tex;

/** Entry point. Only connects the parts; each part lives in its own file. */
export default class LatexToolkitPlugin extends Plugin implements SettingsOwner {
	settings = DEFAULT_SETTINGS;
	private readonly snippets = new SnippetsFile(this, () => ({
		annotationPrefix: this.settings.annotationPrefix,
		noteWords: readWords(this.settings.noteWords),
		leadingSymbols: readWords(this.settings.leadingSymbols),
		custom: this.settings.custom,
		customOff: this.settings.customOff,
		colors: colorsOf(this.settings.palette).keys(),
	}));
	private readonly customCss = new CustomCss(this);
	private readonly mathJax = new MathJaxHook(unchanged, drawCitation, markFormula);
	private readonly citations = new CitationMarks(this.app);
	private readonly suggest = new CitationSuggest(this.app);
	private readonly preview = new CitationPreview(this.app, this.citations);
	private statusBar: HTMLElement | null = null;
	/** Rules that depend on the settings, so they cannot stand in styles.css. */
	private readonly style = document.createElement('style');
	/** How the open notes were drawn. */
	private drawn = unchanged;
	private readonly redrawLater = debounce(() => this.redraw(this.mathJax.transform), REDRAW_DELAY_MS, true);

	async onload(): Promise<void> {
		this.statusBar = this.addStatusBarItem();
		document.head.append(this.style);
		this.register(() => this.style.remove());
		this.settings = readSettings(await this.loadData());
		this.applySettings();
		await this.customCss.load();
		this.addSettingTab(new SettingsTab(this.app, this));

		this.registerEditorExtension(
			snippetInput({
				getTables: () => this.snippets.names,
				measureBrackets,
				getCasesComma: () => this.settings.casesComma,
			}),
		);
		this.registerEditorExtension(formulaHighlight);
		this.registerEditorExtension(statusBarExtension(this.statusBar, () => this.settings.statusBar));
		this.registerEditorExtension(this.citations.editorExtension);
		this.registerEditorSuggest(this.suggest);
		this.registerMarkdownPostProcessor(this.citations.postProcess);
		this.registerEvent(this.app.metadataCache.on('changed', (file, text) => this.citations.refresh(file, text)));
		// A note that a footnote names was made, renamed or deleted.
		this.registerEvent(this.app.metadataCache.on('resolved', () => this.citations.refresh()));
		this.preview.register(this);
		this.register(() => {
			this.mathJax.remove();
			this.redrawLater.cancel();
			void this.redraw(unchanged);
		});
		this.addCommands();

		this.app.workspace.onLayoutReady(async () => {
			await this.snippets.reload();
			// Coming back from the editor where the files were changed.
			this.registerDomEvent(window, 'focus', () => {
				void this.snippets.reloadIfChanged();
				void this.customCss.reloadIfChanged();
			});

			if (await this.mathJax.install()) {
				// Obsidian drew the notes that were open already without the plugin.
				await this.redraw(this.mathJax.transform);
			} else {
				new Notice('LaTeX Toolkit: could not connect to MathJax. Run "Copy diagnostics" and report it.');
			}
		});
	}

	get formulaNames(): SnippetEntry[] {
		return this.snippets.data?.entries.filter(({ group }) => !group.startsWith('text.')) ?? [];
	}

	get customNames(): SnippetEntry[] {
		return this.snippets.data?.entries.filter(({ group }) => group === 'text.custom') ?? [];
	}

	readSnippetsFile(): Promise<string> {
		return this.snippets.read();
	}

	async changeSettings(change: Partial<Settings>): Promise<void> {
		this.settings = { ...this.settings, ...change };
		this.applySettings();
		this.redrawLater();
		await this.saveData(this.settings);
	}

	private applySettings(): void {
		this.snippets.rebuild();
		this.mathJax.transform = makeTransform(this.settings);
		this.suggest.forget();
		const { palette, quoteResult, citationColor, otherColor, missingColor, flashColor, listWidth, listHeight, blockSize, blockScroll } = this.settings;
		const colors = colorsOf(palette);
		const color = (name: string): string => colorOf(name, colors, isCssColor);
		this.style.textContent = [
			paletteCss(colors),
			blockCss(blockSize, blockScroll),
			citationCss(citationColor, otherColor, missingColor, color),
			flashCss(flashColor, color),
			listCss(listWidth, listHeight),
			quoteResult ? '' : HIDE_RESULT_CSS,
		].join('\n');
		this.customCss.toggle(this.settings.custom);
		this.statusBar?.toggle(this.settings.statusBar);
	}

	/** Draws the open notes again whose formulas look different now. */
	private async redraw(transform: Transform): Promise<void> {
		const before = this.drawn;
		this.drawn = transform;
		// Citations are drawn by the plugin as long as it is connected to MathJax.
		const connects = (before === unchanged) !== (transform === unchanged);
		await redrawNotes(this.app, (note) => changesNote(note, before, transform) || (connects && mayCite(note)));
	}

	private addCommands(): void {
		this.addCommand({
			id: 'reload-snippets',
			name: 'Reload snippets.js',
			callback: () => void this.snippets.reload(),
		});
		this.addCommand({
			id: 'copy-diagnostics',
			name: 'Copy diagnostics',
			callback: () => void this.copyDiagnostics(),
		});
		this.addCommand({
			id: 'number-equations',
			name: 'Autonumber equations in current file',
			// In reading view too, so no editor command.
			checkCallback: (checking) => {
				const view = this.app.workspace.getActiveViewOfType(MarkdownView);
				const { headingLevels, firstHeadingNumber } = this.settings;
				if (view && !checking) {
					void numberEquations(this.app, view, { levels: Number(headingLevels), fromFirst: firstHeadingNumber });
				}
				return view !== null;
			},
		});
		this.addCommand({
			id: 'format-captions',
			name: 'Format captions in current file',
			// In reading view too, so no editor command. The classes of the captions are in snippets.js.
			checkCallback: (checking) => {
				const view = this.app.workspace.getActiveViewOfType(MarkdownView);
				const { data } = this.snippets;
				if (view && data && !checking) void runFormatCaptions(this.app, view, data);
				return view !== null && data !== null;
			},
		});
	}

	/** Copies facts about Obsidian's internals. Contains no text of the note. */
	private async copyDiagnostics(): Promise<void> {
		const view = this.app.workspace.getActiveViewOfType(MarkdownView);
		const editor = (view?.editor as { cm?: EditorView } | undefined)?.cm;
		const state = editor?.state;
		const report = {
			obsidian: apiVersion,
			plugin: this.manifest.version,
			mathJax: this.mathJax.describe(),
			names: this.snippets.data?.entries.length ?? null,
			mode: view?.getMode() ?? null,
			cursor: state ? getCursorContext(state) : null,
			nodes: state ? describeNodes(state, state.selection.main.head) : null,
			formulas: editor ? describeFormulas(editor.dom) : null,
		};
		await navigator.clipboard.writeText(JSON.stringify(report, null, '\t'));
		new Notice('Diagnostics copied. They contain no text of the note.');
	}
}
