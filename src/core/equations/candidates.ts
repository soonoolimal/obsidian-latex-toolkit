/** The formulas that a citation can name, for the list that completes a number and for the preview of a citation. */
import { formulaTex, readNote } from './note';
import { placeTags } from './tags';

/** The class of each entry of the list. */
export const ENTRY_CLASS = 'latex-toolkit-suggestion';

export interface Candidate {
	/** The number, as it stands in `\tag{}`. */
	label: string;
	/** The formula without its tags. */
	tex: string;
	/** In a formula with several numbers: the row that this one names, from 0. */
	row: number | null;
	/** Number of rows of the formula, where `row` is one of them. */
	rows: number;
	/** The line of the note on which the formula starts, from 0. */
	line: number;
}

/** The numbers of a note in its order. Of two formulas with the same number, the first one counts. */
export function candidates(text: string): Candidate[] {
	const { lines, parts } = readNote(text);
	const found = new Map<string, Candidate>();
	for (const part of parts) {
		if (part.kind !== 'formula') continue;
		const { tex, rows, tags } = placeTags(formulaTex(lines, part));
		for (const { label, row } of tags) {
			if (label === '' || found.has(label)) continue;
			found.set(label, { label, tex, row: tags.length > 1 ? row : null, rows, line: part.firstLine });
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

/** The formulas that a citation names, in its order. A number that no formula has is left out. */
export function cited(all: readonly Candidate[], numbers: readonly string[]): Candidate[] {
	return [...new Set(numbers)].flatMap((number) => all.find(({ label }) => label === number) ?? []);
}

/**
 * The rule for the size of the list that holds the entries, in pixels.
 *
 * @param width The list is this wide. Without it, the list is as wide as its formulas need.
 * @param height The list is at most this high. Without it, the list keeps the height that Obsidian gives it.
 */
export function listCss(width: string, height: string): string {
	const pixels = (size: string): string | null => (/^[1-9]\d*$/.test(size.trim()) ? `${size.trim()}px` : null);
	const [wide, high] = [pixels(width), pixels(height)];
	const sizes = [wide ? `width: ${wide}; max-width: ${wide};` : 'max-width: none;', high && `max-height: ${high};`];
	return `.suggestion-container:has(.${ENTRY_CLASS}) { ${sizes.filter(Boolean).join(' ')} }`;
}
