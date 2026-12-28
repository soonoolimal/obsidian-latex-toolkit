/**
 * Shows a citation such as `$\ref{eq:1.1}$` as `Eq. 1.1`, wherever Obsidian draws formulas
 * (docs/features.md 14).
 *
 * The citation takes the place of what MathJax would draw, so it stands in the text like any
 * inline formula. Which of its numbers the note really has is only known once it stands in a note.
 */
import type { Text } from '@codemirror/state';
import { type EditorView, ViewPlugin } from '@codemirror/view';
import { type App, editorInfoField, type MarkdownPostProcessorContext, MarkdownView, TFile } from 'obsidian';
import {
	CITATION_CLASS,
	CITATION_WORD,
	citationPieces,
	MISSING_CLASS,
	noteLabels,
	readCitation,
} from '../../core/equations/citations';

/** Holds the numbers that a citation names, so that it can be drawn again. */
const NUMBERS = 'data-numbers';

/** Finds the citations that the plugin drew. */
export const SELECTOR = `.${CITATION_CLASS}[${NUMBERS}]`;

/** What each citation shows now. */
const shown = new WeakMap<Element, string>();

/** A citation in place of an inline formula, or `null` for any other formula. */
export function drawCitation(tex: string, isBlock: boolean): HTMLElement | null {
	const numbers = isBlock ? null : readCitation(tex);
	if (!numbers) return null;
	const citation = document.createElement('span');
	citation.className = CITATION_CLASS;
	citation.setAttribute(NUMBERS, JSON.stringify(numbers));
	fill(citation, null);
	return citation;
}

/** @param known The numbers of the note's formulas. Without them every number counts as there. */
function fill(citation: Element, known: ReadonlySet<string> | null): void {
	const pieces = citationPieces(numbersOf(citation), known);
	const key = JSON.stringify(pieces);
	if (shown.get(citation) === key) return;
	shown.set(citation, key);

	citation.replaceChildren(
		...pieces.flatMap((piece, index) => {
			// A line may end behind a comma, but not inside `Eq. 1.1`.
			const part = document.createElement('span');
			if (index === 0) part.append(CITATION_WORD);
			if (piece.isMissing) {
				const missing = document.createElement('span');
				missing.className = MISSING_CLASS;
				missing.textContent = piece.text;
				part.append(missing);
			} else {
				part.append(piece.text);
			}
			return index === 0 ? [part] : [', ', part];
		}),
	);
}

/** The numbers that a citation names. */
export function numbersOf(citation: Element): string[] {
	try {
		const numbers: unknown = JSON.parse(citation.getAttribute(NUMBERS) ?? '');
		return Array.isArray(numbers) ? numbers.filter((number) => typeof number === 'string') : [];
	} catch {
		return [];
	}
}

/** Shows `???` for the numbers that the note of a citation does not have. */
export class CitationMarks {
	/** The note of each citation that Obsidian drew from Markdown, which may be an embedded one. */
	private readonly paths = new WeakMap<Element, string>();
	/** The numbers of the note in each editor. */
	private readonly labels = new WeakMap<Text, Set<string>>();
	/** The note that was read last. Obsidian draws a note piece by piece. */
	private last: { text: string; known: Set<string> } | null = null;

	constructor(private readonly app: App) {}

	/** For reading view, and for the callouts, tables and embedded notes of Live Preview. */
	readonly postProcess = async (element: HTMLElement, context: MarkdownPostProcessorContext): Promise<void> => {
		const citations = Array.from(element.querySelectorAll(SELECTOR));
		if (citations.length === 0) return;
		const text = await this.textOf(context.sourcePath);
		if (this.last?.text !== text) this.last = { text, known: noteLabels(text) };
		const { known } = this.last;
		for (const citation of citations) {
			this.paths.set(citation, context.sourcePath);
			fill(citation, known);
		}
	};

	/** For the formulas that stand in the lines of Live Preview, and whenever the note changes there. */
	readonly editorExtension = ViewPlugin.define((view) => {
		const mark = (): void => view.requestMeasure({ key: this, read: () => null, write: () => this.markEditor(view) });
		mark();
		return { update: mark };
	});

	/** A note changed: what is drawn of it elsewhere may show other numbers as missing now. */
	refresh(file: TFile, text: string): void {
		let known: Set<string> | null = null;
		this.app.workspace.iterateAllLeaves((leaf) => {
			for (const citation of Array.from(leaf.view.containerEl.querySelectorAll(SELECTOR))) {
				if (this.paths.get(citation) !== file.path) continue;
				known ??= noteLabels(text);
				fill(citation, known);
			}
		});
	}

	/** The note in which a citation stands, which may be an embedded one, and what it holds now. */
	async noteOf(citation: Element): Promise<{ path: string; text: string } | null> {
		const path = this.paths.get(citation) ?? this.viewOf(citation)?.file?.path;
		return path === undefined ? null : { path, text: await this.textOf(path) };
	}

	/** The tab in which an element stands. */
	viewOf(element: Element): MarkdownView | null {
		for (const leaf of this.app.workspace.getLeavesOfType('markdown')) {
			if (leaf.view instanceof MarkdownView && leaf.view.containerEl.contains(element)) return leaf.view;
		}
		return null;
	}

	private markEditor(view: EditorView): void {
		const citations = Array.from(view.contentDOM.querySelectorAll(SELECTOR));
		if (citations.length === 0) return;
		const { doc } = view.state;
		const known = this.labels.get(doc) ?? noteLabels(doc.toString());
		this.labels.set(doc, known);
		const own = view.state.field(editorInfoField, false)?.file?.path;
		for (const citation of citations) {
			// An embedded note has formulas of its own.
			const path = this.paths.get(citation);
			if (path === undefined || path === own) fill(citation, known);
		}
	}

	/** What a note holds now: in an open tab it may be ahead of its file. */
	private async textOf(path: string): Promise<string> {
		for (const leaf of this.app.workspace.getLeavesOfType('markdown')) {
			if (leaf.view instanceof MarkdownView && leaf.view.file?.path === path) return leaf.view.getViewData();
		}
		const file = this.app.vault.getAbstractFileByPath(path);
		return file instanceof TFile ? this.app.vault.cachedRead(file) : '';
	}
}
