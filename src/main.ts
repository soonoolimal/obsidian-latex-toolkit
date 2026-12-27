import type { EditorView } from '@codemirror/view';
import { apiVersion, MarkdownView, Notice, Plugin } from 'obsidian';
import { mayQuoteFormula } from './core/display/quote-marks';
import { describeNodes, getCursorContext } from './editor/context';
import { formulaHighlight } from './editor/highlight/highlight';
import { snippetInput } from './editor/input';
import { displayTest } from './obsidian/display-test';
import { measureBrackets } from './obsidian/bracket-size';
import { MathJaxHook, redrawNotes } from './obsidian/mathjax';
import { SnippetsFile } from './obsidian/snippets-file';
import { statusBarExtension } from './obsidian/status-bar';

/** Entry point. Only connects the parts; each part lives in its own file. */
export default class LatexToolkitPlugin extends Plugin {
	private readonly snippets = new SnippetsFile(this);
	private readonly mathJax = new MathJaxHook();

	async onload(): Promise<void> {
		this.registerEditorExtension(snippetInput(() => this.snippets.names, measureBrackets));
		this.registerEditorExtension(formulaHighlight);
		this.registerEditorExtension(statusBarExtension(this.addStatusBarItem()));
		this.register(() => {
			const isTesting = this.mathJax.rendering !== null;
			this.mathJax.remove();
			void redrawNotes(this.app, isTesting ? undefined : mayQuoteFormula);
		});
		this.addCommands();

		this.app.workspace.onLayoutReady(async () => {
			await this.snippets.reload();
			// Coming back from the editor where snippets.js was changed.
			this.registerDomEvent(window, 'focus', () => void this.snippets.reloadIfChanged());

			if (await this.mathJax.install()) {
				// Obsidian drew the notes that were open already without the plugin.
				await redrawNotes(this.app, mayQuoteFormula);
			} else {
				new Notice('LaTeX Toolkit: could not connect to MathJax. Run "Copy diagnostics" and report it.');
			}
		});
	}

	private addCommands(): void {
		this.addCommand({
			id: 'reload-snippets',
			name: 'Reload snippets.js',
			callback: () => void this.snippets.reload(),
		});
		this.addCommand({
			id: 'toggle-display-test',
			name: 'Test: toggle formula display',
			callback: () => void this.toggleDisplayTest(),
		});
		this.addCommand({
			id: 'copy-diagnostics',
			name: 'Copy diagnostics',
			callback: () => void this.copyDiagnostics(),
		});
	}

	private async toggleDisplayTest(): Promise<void> {
		this.mathJax.rendering = this.mathJax.rendering ? null : displayTest;
		await redrawNotes(this.app);
		new Notice(this.mathJax.rendering ? 'Formula display test: on' : 'Formula display test: off');
	}

	/** Copies facts about Obsidian's internals. Contains no text of the note. */
	private async copyDiagnostics(): Promise<void> {
		const view = this.app.workspace.getActiveViewOfType(MarkdownView);
		const state = (view?.editor as { cm?: EditorView } | undefined)?.cm?.state;
		const report = {
			obsidian: apiVersion,
			plugin: this.manifest.version,
			mathJax: this.mathJax.describe(),
			names: this.snippets.data?.entries.length ?? null,
			mode: view?.getMode() ?? null,
			cursor: state ? getCursorContext(state) : null,
			nodes: state ? describeNodes(state, state.selection.main.head) : null,
		};
		await navigator.clipboard.writeText(JSON.stringify(report, null, '\t'));
		new Notice('Diagnostics copied. They contain no text of the note.');
	}
}
