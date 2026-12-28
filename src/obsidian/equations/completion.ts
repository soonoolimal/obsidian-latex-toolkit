/**
 * The list that completes a number in a citation: `$\ref{eq:1.‸}$` (docs/features.md 15).
 *
 * Each entry shows the formula that the number names. Enter puts the number in; Tab is not taken,
 * so it leaves the citation as it does without the list. The name of a footnote that links to a
 * note brings the formulas of that note: `$\ref{eq:bc‸}$` (docs/features.md 17).
 */
import type { EditorView } from '@codemirror/view';
import {
	type Editor,
	type EditorPosition,
	EditorSuggest,
	type EditorSuggestContext,
	type EditorSuggestTriggerInfo,
	finishRenderMath,
	getLinkpath,
	type TFile,
} from 'obsidian';
import {
	askedFootnotes,
	type Candidate,
	candidates,
	ENTRY_CLASS,
	matching,
	matchingOther,
	writtenNumber,
} from '../../core/equations/candidates';
import { noteFootnotes } from '../../core/equations/citations';
import { citationAt } from '../../editor/equations/citation';
import { drawEntry } from './entry';

export class CitationSuggest extends EditorSuggest<Candidate> {
	/** The numbers that the citation names already. */
	private others: string[] = [];
	/** The candidates of the note as it was read last, and the links of its footnotes that name a note. */
	private note: { text: string; candidates: Candidate[]; footnotes: Map<string, string> } | null = null;
	/** The candidates of the notes that footnotes name, by path, as they were when last read. */
	private readonly notes = new Map<string, { mtime: number; candidates: Candidate[] }>();
	/** Where a number was chosen. The list stays away until something else is typed. */
	private chosen: { line: number; ch: number; text: string } | null = null;
	/** What the entries show. Each key makes the list anew, and drawing a formula takes time. */
	private readonly drawn = new Map<string, HTMLElement[]>();

	/** Whether MathJax is still to be told that formulas were drawn. */
	private isFinishing = false;

	onTrigger(cursor: EditorPosition, editor: Editor): EditorSuggestTriggerInfo | null {
		const view = (editor as { cm?: EditorView }).cm;
		const citation = view ? citationAt(view.state) : null;
		const { chosen } = this;
		const isChosen =
			chosen?.line === cursor.line && chosen.ch === cursor.ch && chosen.text === editor.getLine(cursor.line);
		if (!isChosen) this.chosen = null;
		if (!citation || isChosen) return null;
		this.others = citation.others;
		return { start: editor.offsetToPos(citation.from), end: editor.offsetToPos(citation.to), query: citation.typed };
	}

	getSuggestions({ editor, query, file }: EditorSuggestContext): Candidate[] | Promise<Candidate[]> {
		const text = editor.getValue();
		if (this.note?.text !== text) {
			const footnotes = new Map<string, string>();
			for (const { name, link } of noteFootnotes(text)) if (!footnotes.has(name)) footnotes.set(name, link);
			this.note = { text, candidates: candidates(text), footnotes };
			this.keep('', this.note.candidates);
		}
		const { footnotes } = this.note;
		const own = matching(this.note.candidates, query, this.others);

		// Another note is read only once the name of its footnote is typed. Of two footnotes for one note, the first counts.
		const paths = new Set<string>();
		const asked = askedFootnotes(query, [...footnotes.keys()]).flatMap((footnote) => {
			const other = this.app.metadataCache.getFirstLinkpathDest(getLinkpath(footnotes.get(footnote) ?? ''), file?.path ?? '');
			if (!other || paths.has(other.path)) return [];
			paths.add(other.path);
			return [{ footnote, file: other }];
		});
		const listed = (read: readonly Candidate[][]): Candidate[] => [
			...own,
			...asked.flatMap(({ footnote, file: other }, index) =>
				matchingOther({ footnote, title: other.basename, candidates: read[index] ?? [] }, query, this.others),
			),
		];
		const known = asked.map(({ file: other }) => this.known(other));
		if (known.every((each) => each !== null)) return listed(known);
		return Promise.all(asked.map(({ file: other }) => this.read(other))).then(listed);
	}

	/** The candidates of another note, if it was read and has not changed since. */
	private known(file: TFile): Candidate[] | null {
		const note = this.notes.get(file.path);
		return note?.mtime === file.stat.mtime ? note.candidates : null;
	}

	private async read(file: TFile): Promise<Candidate[]> {
		const known = this.known(file);
		if (known) return known;
		const note = { mtime: file.stat.mtime, candidates: candidates(await this.app.vault.cachedRead(file)) };
		this.notes.set(file.path, note);
		this.keep(file.basename, note.candidates);
		return note.candidates;
	}

	/** Of what is drawn of a note, keeps what the note still has. The note itself has no title here. */
	private keep(title: string, all: readonly Candidate[]): void {
		const from = title === '' ? undefined : { footnote: '', title };
		const keys = new Set(all.map((candidate) => keyOf({ ...candidate, from })));
		for (const key of this.drawn.keys()) if (key.startsWith(`${title}\n`) && !keys.has(key)) this.drawn.delete(key);
	}

	renderSuggestion(candidate: Candidate, entry: HTMLElement): void {
		entry.classList.add(ENTRY_CLASS);
		const parts = this.drawn.get(keyOf(candidate)) ?? drawEntry(candidate);
		if (parts) this.drawn.set(keyOf(candidate), parts);
		entry.append(...(parts ?? [candidate.tex]));
		// Once for all entries of the list.
		if (this.isFinishing) return;
		this.isFinishing = true;
		queueMicrotask(() => {
			this.isFinishing = false;
			void finishRenderMath();
		});
	}

	selectSuggestion(candidate: Candidate): void {
		if (!this.context) return;
		const { editor, start, end } = this.context;
		const label = writtenNumber(candidate);
		const line = editor.getLine(start.line);
		const ch = start.ch + label.length;
		this.chosen = { line: start.line, ch, text: line.slice(0, start.ch) + label + line.slice(end.ch) };
		editor.transaction({
			changes: [{ from: start, to: end, text: label }],
			selection: { from: { line: start.line, ch } },
		});
		this.close();
	}

	/** Draws the formulas anew from now on, as they look different after a change of the settings. */
	forget(): void {
		this.drawn.clear();
	}
}

/** Tells an entry from all others: its number and what it shows, and for another note the title of that note. */
function keyOf({ label, tex, from }: Candidate): string {
	return `${from?.title ?? ''}\n${label}\n${tex}`;
}
