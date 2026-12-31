/** What the command `Autonumber equations` does to a note: its formulas numbered, its citations in step. */
import { citationsOf, missingCitations, noteLabels, renameCitations } from './citations';
import { applyChanges, type Change, type Numbering, numberNote, type Unclosed } from './number';

export interface Plan {
	numbering: Numbering;
	/** The changes to formulas and citations, in the order of the note. */
	changes: Change[];
	/** Number of citations that change. */
	citations: number;
	/** The labels that the note cites. */
	cited: Set<string>;
	/** Lines of the citations that name no formula once the note has changed. */
	missing: number[];
	/**
	 * The numbers that no formula had and that one has now. A citation that names one of them was
	 * written for no formula of this note as it was, so it may mean another one.
	 */
	taken: Set<string>;
	/** Lines of the citations that name one of those numbers, once the note has changed. */
	stale: number[];
}

/**
 * @param byHeadings Whether the numbers follow the headings, as in `1.2.3`, or count through the note.
 */
export function planNumbering(text: string, byHeadings: boolean): Plan | Unclosed {
	const numbering = numberNote(text, byHeadings);
	if ('unclosed' in numbering) return numbering;
	const here = renameCitations(text, numbering.renamed, null, true);
	// A citation cannot stand in a block formula. Should one look as if it did, the formula wins.
	const citations = here.changes.filter(({ from, to }) => !numbering.changes.some((change) => from < change.to && change.from < to));
	const changes = [...numbering.changes, ...citations].sort((one, other) => one.from - other.from);
	const after = applyChanges(text, changes);
	const labels = noteLabels(text);
	const taken = new Set([...noteLabels(after)].filter((label) => !labels.has(label)));
	const missing = missingCitations(after);
	// A line that is told for a number that no formula has is not told twice.
	const stale = citationsOf(text, taken)
		.map((line) => lineAfter(text, changes, line))
		.filter((line) => !missing.includes(line));
	return { numbering, changes, citations: citations.length, cited: here.cited, missing, taken, stale };
}

/** The line, from 1, on which a line of the text stands once the changes are made. */
function lineAfter(text: string, changes: readonly Change[], line: number): number {
	const breaks = (part: string): number => part.split('\n').length - 1;
	const start = text.split('\n', line - 1).reduce((sum, above) => sum + above.length + 1, 0);
	let moved = line;
	for (const { from, to, insert } of changes) if (to <= start) moved += breaks(insert) - breaks(text.slice(from, to));
	return moved;
}
