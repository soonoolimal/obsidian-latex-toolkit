/**
 * The list that completes a number in a citation: `$\ref{eq:1.‸}$` (docs/features.md 15).
 *
 * Each entry shows the formula that the number names. Enter puts the number in; Tab is not taken,
 * so it leaves the citation as it does without the list.
 */
import type { EditorView } from '@codemirror/view';
import {
	type Editor,
	type EditorPosition,
	EditorSuggest,
	type EditorSuggestContext,
	type EditorSuggestTriggerInfo,
	finishRenderMath,
} from 'obsidian';
import { type Candidate, candidates, ENTRY_CLASS, matching } from '../../core/equations/candidates';
import { citationAt } from '../../editor/equations/citation';
import { drawEntry } from './entry';

export class CitationSuggest extends EditorSuggest<Candidate> {
	/** The numbers that the citation names already. */
	private others: string[] = [];
	/** The candidates of the note as it was read last. */
	private note: { text: string; candidates: Candidate[] } | null = null;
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

	getSuggestions({ editor, query }: EditorSuggestContext): Candidate[] {
		const text = editor.getValue();
		if (this.note?.text !== text) {
			this.note = { text, candidates: candidates(text) };
			const keys = new Set(this.note.candidates.map(keyOf));
			for (const key of this.drawn.keys()) if (!keys.has(key)) this.drawn.delete(key);
		}
		return matching(this.note.candidates, query, this.others);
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

	selectSuggestion({ label }: Candidate): void {
		if (!this.context) return;
		const { editor, start, end } = this.context;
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

/** Tells an entry from all others of a note: its number and what it shows. */
function keyOf({ label, tex }: Candidate): string {
	return `${label}\n${tex}`;
}
