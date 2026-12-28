/**
 * Shows a citation such as `$\ref{eq:1.1}$` as `Eq. 1.1`, wherever Obsidian draws formulas
 * (docs/features.md 14).
 *
 * The citation takes the place of what MathJax would draw, so it stands in the text like any
 * inline formula. Which of its numbers there really are is only known once it stands in a note:
 * the note's own formulas, and those of the notes that its footnotes name (docs/features.md 17).
 */
import type { Text } from '@codemirror/state';
import { type EditorView, ViewPlugin } from '@codemirror/view';
import {
	type App,
	editorInfoField,
	getLinkpath,
	type MarkdownPostProcessorContext,
	MarkdownView,
	TFile,
} from 'obsidian';
import {
	CITATION_CLASS,
	CITATION_WORD,
	citationPieces,
	type KnownNumbers,
	MISSING_CLASS,
	noteFootnotes,
	noteLabels,
	OTHER_CLASS,
	readCitation,
	splitNumber,
} from '../../core/equations/citations';

/** Holds the numbers that a citation names, so that it can be drawn again. */
const NUMBERS = 'data-numbers';

/** Finds the citations that the plugin drew. */
export const SELECTOR = `.${CITATION_CLASS}[${NUMBERS}]`;

/** What each citation shows now. */
const shown = new WeakMap<Element, string>();

/** What a note says about formulas: the numbers of its own, and the notes that its footnotes name. */
interface NoteFacts {
	labels: Set<string>;
	/** The link of each footnote that holds nothing but a link to a note. */
	footnotes: Map<string, string>;
}

function factsOf(text: string): NoteFacts {
	const footnotes = new Map<string, string>();
	for (const { name, link } of noteFootnotes(text)) if (!footnotes.has(name)) footnotes.set(name, link);
	return { labels: noteLabels(text), footnotes };
}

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

/** @param known The numbers that there are. Without them every number counts as there. */
function fill(citation: Element, known: KnownNumbers | null): void {
	const pieces = citationPieces(numbersOf(citation), known);
	const key = JSON.stringify(pieces);
	if (shown.get(citation) === key) return;
	shown.set(citation, key);

	citation.replaceChildren(
		...pieces.flatMap((piece, index) => {
			// A line may end behind a comma, but not inside `Eq. 1.1`. `Eq.` and the comma have the colour of their number.
			const part = document.createElement('span');
			if (piece.isOther) part.className = OTHER_CLASS;
			if (index === 0) part.append(CITATION_WORD);
			if (piece.isMissing) {
				const missing = document.createElement('span');
				missing.className = MISSING_CLASS;
				missing.textContent = piece.text;
				part.append(missing);
			} else {
				part.append(piece.text);
			}
			if (index < pieces.length - 1) part.append(',');
			return index === 0 ? [part] : [' ', part];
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

/** Shows `???` for the numbers that there are not, in the note of a citation or in another note that it names. */
export class CitationMarks {
	/** The note of each citation that Obsidian drew from Markdown, which may be an embedded one. */
	private readonly paths = new WeakMap<Element, string>();
	/** What the note in each editor says. */
	private readonly docs = new WeakMap<Text, NoteFacts>();
	/** What each note said when it was last looked at. */
	private readonly notes = new Map<string, { text: string; facts: NoteFacts }>();
	/** The numbers of the notes that footnotes name, by path, and the notes that are being read. */
	private readonly others = new Map<string, Set<string>>();
	private readonly reading = new Set<string>();

	constructor(private readonly app: App) {}

	/** For reading view, and for the callouts, tables and embedded notes of Live Preview. */
	readonly postProcess = async (element: HTMLElement, context: MarkdownPostProcessorContext): Promise<void> => {
		const citations = Array.from(element.querySelectorAll(SELECTOR));
		if (citations.length === 0) return;
		const known = this.known(context.sourcePath, this.factsOf(context.sourcePath, await this.textOf(context.sourcePath)));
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

	/**
	 * A note changed, or links lead elsewhere now: what is drawn may show other numbers as missing.
	 *
	 * @param text What the changed note holds now.
	 */
	refresh(file?: TFile, text?: string): void {
		if (file && text !== undefined && this.others.has(file.path)) this.others.set(file.path, noteLabels(text));
		void this.fillAll(file && text !== undefined ? { path: file.path, text } : undefined);
	}

	/**
	 * Fills every citation that is drawn anywhere.
	 *
	 * @param changed A note of which it is known what it holds now.
	 */
	private async fillAll(changed?: { path: string; text: string }): Promise<void> {
		const drawn = new Map<string, Element[]>();
		this.app.workspace.iterateAllLeaves((leaf) => {
			const own = leaf.view instanceof MarkdownView ? leaf.view.file?.path : undefined;
			for (const citation of Array.from(leaf.view.containerEl.querySelectorAll(SELECTOR))) {
				const path = this.paths.get(citation) ?? own;
				if (path !== undefined) drawn.set(path, [...(drawn.get(path) ?? []), citation]);
			}
		});
		for (const [path, citations] of drawn) {
			const text = path === changed?.path ? changed.text : await this.textOf(path);
			const known = this.known(path, this.factsOf(path, text));
			for (const citation of citations) fill(citation, known);
		}
	}

	/** @param path The note in which the citations stand. */
	private known(path: string, facts: NoteFacts): KnownNumbers {
		return {
			has: (number) => {
				const { footnote, local } = splitNumber(number);
				if (footnote === null) return facts.labels.has(local);
				const link = facts.footnotes.get(footnote);
				const file = link === undefined ? null : this.app.metadataCache.getFirstLinkpathDest(getLinkpath(link), path);
				if (!file) return false;
				const labels = this.others.get(file.path);
				// Until the other note is read, its numbers count as there.
				if (!labels) void this.read(file);
				return labels?.has(local) ?? true;
			},
		};
	}

	/** Reads the numbers of a note that a footnote names, and fills the citations again. */
	private async read(file: TFile): Promise<void> {
		if (this.reading.has(file.path)) return;
		this.reading.add(file.path);
		const labels = noteLabels(await this.textOf(file.path));
		this.reading.delete(file.path);
		this.others.set(file.path, labels);
		await this.fillAll();
	}

	private factsOf(path: string, text: string): NoteFacts {
		const note = this.notes.get(path);
		if (note?.text === text) return note.facts;
		const facts = factsOf(text);
		this.notes.set(path, { text, facts });
		return facts;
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
		const facts = this.docs.get(doc) ?? factsOf(doc.toString());
		this.docs.set(doc, facts);
		const own = view.state.field(editorInfoField, false)?.file?.path;
		const known = this.known(own ?? '', facts);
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
