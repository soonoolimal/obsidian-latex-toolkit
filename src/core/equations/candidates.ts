/** The formulas that a citation can name, for the list that completes a number. */
import { formulaTex, readNote } from './note';
import { placeTags } from './tags';

export interface Candidate {
	/** The number, as it stands in `\tag{}`. */
	label: string;
	/** The formula without its tags. */
	tex: string;
	/** In a formula with several numbers: the row that this one names, from 0. */
	row: number | null;
	/** Number of rows of the formula, where `row` is one of them. */
	rows: number;
}

/** The numbers of a note in its order. Of two formulas with the same number, the first one counts. */
export function candidates(text: string): Candidate[] {
	const { lines, parts } = readNote(text);
	const found = new Map<string, Candidate>();
	for (const part of parts) {
		if (part.kind !== 'formula') continue;
		const { tex, rows, tags } = placeTags(formulaTex(lines, part));
		for (const { label, row } of tags) {
			if (label !== '' && !found.has(label)) found.set(label, { label, tex, row: tags.length > 1 ? row : null, rows });
		}
	}
	return [...found.values()];
}

/**
 * The candidates that a typed start of a number leaves.
 *
 * @param others The numbers that the citation names already.
 */
export function matching(all: readonly Candidate[], typed: string, others: readonly string[]): Candidate[] {
	return all.filter(({ label }) => label.startsWith(typed) && !others.includes(label));
}
