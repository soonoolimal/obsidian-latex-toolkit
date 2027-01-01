/** The formulas that a citation can name, for the list that completes a number and for the preview of a citation. */
import { formulaTex, readNote } from '../text/note';
import { NOTE_MARK, splitNumber } from './citations';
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
	/** For a formula of another note: the footnote that names the note, and the title of the note. */
	from?: { footnote: string; title: string };
}

/** The formulas of a note that a footnote names. */
export interface OtherNote {
	footnote: string;
	title: string;
	candidates: readonly Candidate[];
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

/**
 * The footnotes whose notes a typed start of a number asks for. Before the mark, as in `bc^2.1`,
 * stands the whole name. Without the mark, letters start a name, and a digit starts a number of
 * the note itself.
 *
 * @param names The footnotes that name a note.
 */
export function askedFootnotes(typed: string, names: readonly string[]): string[] {
	const mark = typed.indexOf(NOTE_MARK);
	if (mark >= 0) return names.filter((name) => name === typed.slice(0, mark).trim());
	return typed === '' || /^\d/.test(typed) ? [] : names.filter((name) => name.startsWith(typed));
}

/**
 * The candidates of another note that a typed start of a number leaves: all of them while only
 * the footnote is typed, and behind the mark those whose number starts so.
 *
 * @param others The numbers that the citation names already, those of another note as `bc^2.1.3`.
 */
export function matchingOther(note: OtherNote, typed: string, others: readonly string[]): Candidate[] {
	const mark = typed.indexOf(NOTE_MARK);
	const start = mark < 0 ? '' : typed.slice(mark + 1).replace(/^\s*\{/, '').replace(/\}\s*$/, '').trim();
	const { footnote, title } = note;
	return note.candidates
		.filter(({ label }) => label.startsWith(start) && !others.includes(footnote + NOTE_MARK + label))
		.map((candidate) => ({ ...candidate, from: { footnote, title } }));
}

/** What choosing a candidate writes into the citation: `2.1.3`, or `bc^{2.1.3}` for another note. */
export function writtenNumber({ label, from }: Candidate): string {
	return from ? `${from.footnote}${NOTE_MARK}{${label}}` : label;
}

/**
 * The formulas that a citation names, in its order. A number that no formula has is left out.
 *
 * @param numbers Those of another note as `bc^2.1.3`.
 * @param notes The notes that the footnotes of the citation name, as far as there are such notes.
 */
export function cited(all: readonly Candidate[], numbers: readonly string[], notes: readonly OtherNote[] = []): Candidate[] {
	return [...new Set(numbers)].flatMap((number) => {
		const { footnote, local } = splitNumber(number);
		if (footnote === null) return all.find(({ label }) => label === local) ?? [];
		const note = notes.find((each) => each.footnote === footnote);
		const found = note?.candidates.find(({ label }) => label === local);
		return note && found ? { ...found, from: { footnote, title: note.title } } : [];
	});
}

/** The footnotes of the numbers that a citation names of other notes. */
export function citedFootnotes(numbers: readonly string[]): string[] {
	return [...new Set(numbers.flatMap((number) => splitNumber(number).footnote ?? []))];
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
