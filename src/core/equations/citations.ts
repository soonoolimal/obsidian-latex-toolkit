// Derived from friedparrot/obsidian-equation-citator@1.3.12 (src/utils/core/citation_utils.tsx,
// src/utils/string_processing/regexp_utils.tsx, src/utils/parsers/footnote_parser.tsx),
// Apache-2.0, Copyright 2025 FriedParrot. Modified for LaTeX Toolkit.

/**
 * Citations of formulas: `$\ref{eq:1.1}$`, several at once as in `1.1, 1.3`, a range as in
 * `1.1~3`, and a formula of another note as in `1^{2.3}` with the footnote `[^1]: [[Other note]]`.
 *
 * A citation is an inline formula that holds `\ref{eq:…}` and nothing else. What is shown, what
 * the list completes, what the keys do and what the numbering rewrites all read it in one place,
 * `citationOf`.
 */
import type { Change } from '../text/changes';
import { inlines } from '../text/inline';
import { closesFence, fenceAt, formulaTex, propertiesEnd, readNote } from '../text/note';
import { tagLabels } from './tags';

export interface RenamedCitations {
	/** One change for each citation that names another number now. */
	changes: Change[];
	/** The labels that the citations name, before the change. */
	cited: Set<string>;
}

const REF = '\\ref{';
const PREFIX = /^\s*eq:/;

interface Citation {
	/** What stands in the braces, and where that starts in the formula. */
	text: string;
	from: number;
	/** How it starts, up to its numbers: `eq:`, with the spaces before it. */
	prefix: string;
}

/**
 * @param tex What stands between the dollar signs.
 * @returns `null` for a formula that is no citation: one that holds something else as well, and
 * one whose brace nothing closes.
 */
function citationOf(tex: string): Citation | null {
	const start = tex.length - tex.trimStart().length;
	const end = tex.trimEnd().length;
	if (!tex.startsWith(REF, start)) return null;
	const from = start + REF.length;
	let depth = 1;
	for (let index = from; index < end; index++) {
		const char = tex.charAt(index);
		if (char === '{') depth++;
		if (char !== '}' || --depth > 0) continue;
		// The brace that closes it is the last thing in the formula.
		const text = tex.slice(from, index);
		const prefix = PREFIX.exec(text)?.[0];
		return index === end - 1 && prefix !== undefined ? { text, from, prefix } : null;
	}
	return null;
}

/**
 * @param renamed The labels of the formulas of one note, and their numbers now.
 * @param footnotes In another note: its footnotes that name that note. `null` in the note itself.
 * @param tidy Whether the spaces of every citation are put right as well: one behind each comma, and no others.
 */
export function renameCitations(
	text: string,
	renamed: ReadonlyMap<string, string>,
	footnotes: ReadonlySet<string> | null,
	tidy = false,
): RenamedCitations {
	const changes: Change[] = [];
	const cited = new Set<string>();
	const rename = (label: string): string => {
		cited.add(label);
		return renamed.get(label) ?? label;
	};

	for (const { text: line, from } of proseLines(text)) {
		for (const formula of formulasOf(line)) {
			const citation = citationOf(formula.tex);
			if (!citation) continue;
			const { text: label, prefix } = citation;
			const items = splitList(label.slice(prefix.length)).map((item) => renameItem(item, footnotes, rename));
			const start = from + formula.from + citation.from;
			const written = tidy ? `eq:${tidied(items.join(','))}` : prefix + items.join(',');
			if (written !== label) changes.push({ from: start, to: start + label.length, insert: written });
		}
	}
	return { changes, cited };
}

/** The classes of what a citation is drawn as, of the numbers of another note and of the `???` in it. */
export const CITATION_CLASS = 'latex-toolkit-citation';
export const OTHER_CLASS = 'latex-toolkit-other';
export const MISSING_CLASS = 'latex-toolkit-missing';

/** The colour of the numbers of another note when the settings name none. */
export const OTHER_DEFAULT = 'green';

/** Stands between the footnote that names another note and a number of that note: `bc^2.3`. */
export const NOTE_MARK = '^';

/** What a citation shows in front of its numbers. */
export const CITATION_WORD = 'Eq. ';

/** What a citation shows for a number that no formula of the note has. */
const MISSING_NUMBER = '???';

/** A part of what a citation shows: a number, a range such as `1.1-1.3`, or `???`. */
export interface CitationPiece {
	text: string;
	isMissing: boolean;
	/** Whether it names formulas of another note. */
	isOther: boolean;
}

/** Tells which numbers there are. A number of another note is asked for as `bc^2.3`. */
export interface KnownNumbers {
	has(number: string): boolean;
}

/**
 * The numbers that an inline formula cites, if it is a citation. A range such as `1.1~3` stands
 * for each of its numbers. A number of another note, written `bc^{2.3}` or `bc^2.3`, is given as
 * `bc^2.3`.
 *
 * @param tex What stands between the dollar signs.
 * @returns `null` for anything else.
 */
export function readCitation(tex: string): string[] | null {
	const citation = citationOf(tex);
	if (!citation) return null;
	const items = splitList(citation.text.slice(citation.prefix.length)).map((item) => item.trim());
	return items.filter((item) => item !== '').flatMap(numbersOfItem);
}

/** The numbers that one item of a citation stands for. */
function numbersOfItem(item: string): string[] {
	const mark = item.indexOf(NOTE_MARK);
	if (mark < 0) return rangeOf(item) ?? [item];
	const footnote = item.slice(0, mark).trim();
	const rest = item.slice(mark + 1).trim();
	const local = /^\{[^]*\}$/.test(rest) ? rest.slice(1, -1).trim() : rest;
	return (rangeOf(local) ?? [local]).map((number) => footnote + NOTE_MARK + number);
}

/** The footnote and the number of `bc^2.3`. A number of the note itself has no footnote. */
export function splitNumber(number: string): { footnote: string | null; local: string } {
	const mark = number.indexOf(NOTE_MARK);
	return mark < 0 ? { footnote: null, local: number } : { footnote: number.slice(0, mark), local: number.slice(mark + 1) };
}

/**
 * What a citation shows behind `Eq. `, to be joined with `, `. Three numbers or more of one note
 * that follow one another become a range, as in `1.1-1.3`. The footnote of another note is not shown.
 *
 * @param known The numbers that there are. Without them every number counts as there.
 */
export function citationPieces(numbers: readonly string[], known: KnownNumbers | null): CitationPiece[] {
	const pieces: CitationPiece[] = [];
	let run: string[] = [];
	const close = (): void => {
		const locals = run.map((number) => splitNumber(number).local);
		const texts = locals.length >= 3 ? [`${locals[0] ?? ''}-${locals[locals.length - 1] ?? ''}`] : locals;
		const isOther = splitNumber(run[0] ?? '').footnote !== null;
		pieces.push(...texts.map((text) => ({ text, isMissing: false, isOther })));
		run = [];
	};
	for (const number of numbers) {
		if (known && !known.has(number)) {
			close();
			pieces.push({ text: MISSING_NUMBER, isMissing: true, isOther: splitNumber(number).footnote !== null });
			continue;
		}
		// The footnote is part of the number here, so a run never goes from one note into another.
		if (run.length > 0 && !follows(run[run.length - 1] ?? '', number)) close();
		run.push(number);
	}
	close();
	return pieces.length > 0 ? pieces : [{ text: MISSING_NUMBER, isMissing: true, isOther: false }];
}

/** The numbers that the formulas of a note have. */
export function noteLabels(text: string): Set<string> {
	const { lines, parts } = readNote(text);
	const labels = new Set<string>();
	for (const part of parts) {
		if (part.kind !== 'formula') continue;
		for (const label of tagLabels(formulaTex(lines, part))) if (label !== '') labels.add(label);
	}
	return labels;
}

/** The lines, from 1, of the citations that name a number that no formula of the note has. */
export function missingCitations(text: string): number[] {
	const known = noteLabels(text);
	return citationLines(text, (own) => citationPieces(own, known).some((piece) => piece.isMissing));
}

/** The lines, from 1, of the citations that name one of these numbers of the note. */
export function citationsOf(text: string, numbers: ReadonlySet<string>): number[] {
	return citationLines(text, (own) => own.some((number) => numbers.has(number)));
}

/**
 * The lines, from 1, of the citations whose numbers pass a test. The numbers of other notes are
 * not looked at, nor a citation that names those only.
 */
function citationLines(text: string, test: (own: string[]) => boolean): number[] {
	const lines: number[] = [];
	for (const { text: line, index } of proseLines(text)) {
		const passes = formulasOf(line).some((formula) => {
			const numbers = readCitation(formula.tex);
			const own = numbers?.filter((number) => splitNumber(number).footnote === null) ?? [];
			return numbers !== null && (numbers.length === 0 || own.length > 0) && test(own);
		});
		if (passes) lines.push(index + 1);
	}
	return lines;
}

/** The number of a citation that the cursor is in. Places are those in the formula. */
export interface OpenCitation {
	/** Where the number starts and ends. */
	from: number;
	to: number;
	/** What stands of it before the cursor. */
	typed: string;
	/** The other numbers of the citation, those of another note as `bc^2.3`. */
	others: string[];
}

/**
 * A number is what stands between two commas of the citation, without the spaces around it. So
 * what takes its place never reaches beyond the braces of the citation.
 *
 * @param tex What stands between the dollar signs.
 * @param column The place of the cursor in it.
 * @returns `null` where the cursor is not among the numbers of a citation.
 */
export function openCitation(tex: string, column: number): OpenCitation | null {
	const citation = citationOf(tex);
	if (!citation) return null;
	const listFrom = citation.from + citation.prefix.length;
	if (column < listFrom || column > citation.from + citation.text.length) return null;

	let from = listFrom;
	const others: string[] = [];
	let open: OpenCitation | null = null;
	for (const item of splitList(citation.text.slice(citation.prefix.length))) {
		const to = from + item.length;
		const number = item.trim();
		const numberFrom = from + item.length - item.trimStart().length;
		if (open === null && column >= numberFrom && column <= to) {
			open = { from: numberFrom, to: Math.max(numberFrom + number.length, column), typed: tex.slice(numberFrom, column), others };
		} else {
			// In the space before a number, a new one starts.
			if (open === null && column <= to) open = { from: column, to: column, typed: '', others };
			if (number !== '') others.push(...numbersOfItem(number));
		}
		from = to + 1;
	}
	return open;
}

/** Whether a note may hold a citation. Taking other text for one does no harm. */
export function mayCite(text: string): boolean {
	return /\\ref\{\s*eq:/.test(text);
}

/**
 * The rules for the colours that the settings name. Without one, styles.css gives Obsidian's
 * colour to a citation and to `???`, and the numbers of another note get a colour of their own.
 *
 * @param colorOf The colour that a setting names, or nothing if it is empty or names none.
 */
export function citationCss(citation: string, other: string, missing: string, colorOf: (name: string) => string): string {
	const rule = (name: string, color: string): string => (color === '' ? '' : `span.${name} { color: ${color}; }`);
	const rules = [
		rule(CITATION_CLASS, colorOf(citation)),
		rule(OTHER_CLASS, colorOf(other) || colorOf(OTHER_DEFAULT)),
		rule(MISSING_CLASS, colorOf(missing)),
	];
	return rules.filter(Boolean).join('\n');
}

/** The class of a formula that lights up after a jump to it, and the variable that holds its colour. */
export const FLASH_CLASS = 'latex-toolkit-flash';
const FLASH_COLOR = '--latex-toolkit-flash-color';
/** How much of the chosen colour shows. The formula must stay readable through it. */
const FLASH_SHARE = '40%';

/** The colour in which a formula lights up when the settings name none. */
export const FLASH_DEFAULT = 'khaki';

/**
 * The rule for the colour in which a formula lights up, which is made translucent.
 *
 * @param colorOf The colour that a setting names, or nothing if it is empty or names none.
 */
export function flashCss(color: string, colorOf: (name: string) => string): string {
	const value = colorOf(color) || colorOf(FLASH_DEFAULT);
	return value === '' ? '' : `body .${FLASH_CLASS} { ${FLASH_COLOR}: color-mix(in srgb, ${value} ${FLASH_SHARE}, transparent); }`;
}

/** Whether a number is the one after another, as 1.3 after 1.2. */
function follows(before: string, number: string): boolean {
	const [, stem, digits] = /^([^]*?)(\d+)$/.exec(before) ?? [];
	return stem !== undefined && number === `${stem}${Number(digits) + 1}`;
}

/** The names of the footnotes that hold nothing but a link to a note, and what they link to. */
export function noteFootnotes(text: string): { name: string; link: string }[] {
	const footnotes: { name: string; link: string }[] = [];
	for (const { text: line } of proseLines(text)) {
		const [, name, link] = /^\[\^([^\]\s]+)\]:\s*\[\[([^|\]]+)(?:\|[^\]]*)?\]\]\s*$/.exec(line) ?? [];
		if (name !== undefined && link !== undefined) footnotes.push({ name, link: link.trim() });
	}
	return footnotes;
}

/** The link of each footnote that holds nothing but a link to a note. Of two with one name, the first counts. */
export function footnoteLinks(text: string): Map<string, string> {
	const links = new Map<string, string>();
	for (const { name, link } of noteFootnotes(text)) if (!links.has(name)) links.set(name, link);
	return links;
}

/** The lines of a note that are not code and not properties, with their place in the note. */
function proseLines(text: string): { text: string; from: number; index: number }[] {
	const lines = text.split('\n');
	const prose: { text: string; from: number; index: number }[] = [];
	const start = propertiesEnd(lines);
	let from = lines.slice(0, start).reduce((sum, line) => sum + line.length + 1, 0);
	let fence: ReturnType<typeof fenceAt> = null;
	for (const [index, line] of lines.entries()) {
		if (index < start) continue;
		if (fence) {
			if (closesFence(line, fence)) fence = null;
		} else {
			fence = fenceAt(line);
			if (!fence) prose.push({ text: line, from, index });
		}
		from += line.length + 1;
	}
	return prose;
}

/** The inline formulas of a line: what stands between the dollar signs of each, and where that starts. */
function formulasOf(line: string): { tex: string; from: number }[] {
	return inlines(line)
		.filter(({ kind }) => kind === 'formula')
		.map(({ from, to }) => ({ tex: line.slice(from + 1, to - 1), from: from + 1 }));
}

/** A list with one space behind each comma, and no other spaces. */
function tidied(list: string): string {
	return list.replace(/\s+/g, '').replace(/,/g, ', ');
}

/** Splits at the commas that are not in braces. */
function splitList(list: string): string[] {
	const items: string[] = [];
	let depth = 0;
	let start = 0;
	for (let index = 0; index < list.length; index++) {
		const char = list.charAt(index);
		if (char === '{') depth++;
		if (char === '}') depth--;
		if (char === ',' && depth === 0) {
			items.push(list.slice(start, index));
			start = index + 1;
		}
	}
	return [...items, list.slice(start)];
}

/** One item of a citation, with the spaces around it: `1.1`, `1.1~3`, `1^{2.3}`. */
function renameItem(item: string, footnotes: ReadonlySet<string> | null, rename: (label: string) => string): string {
	const [, lead = '', body = '', trail = ''] = /^(\s*)([^]*?)(\s*)$/.exec(item) ?? [];
	const caret = body.indexOf('^');
	const footnote = caret < 0 ? null : body.slice(0, caret).trim();
	if (footnotes ? footnote === null || !footnotes.has(footnote) : footnote !== null) return item;

	const rest = body.slice(caret + 1).trim();
	const hasBraces = footnote !== null && /^\{[^]*\}$/.test(rest);
	const local = hasBraces ? rest.slice(1, -1).trim() : rest;
	const range = rangeOf(local);
	const before = range ?? [local];
	const labels = before.map(rename);
	// Where no number changes, the item stays as it is written.
	if (labels.every((label, index) => label === before[index])) return item;
	const pieces = range ? joinRanges(labels) : labels;
	const write = (piece: string): string => (footnote === null ? piece : `${footnote}^${hasBraces ? `{${piece}}` : piece}`);
	return lead + pieces.map(write).join(', ') + trail;
}

/** The labels that a range such as `1.2~4` stands for: 1.2, 1.3 and 1.4. */
function rangeOf(local: string): string[] | null {
	const [, stem, first, last] = /^([^]*?)(\d+)\s*~\s*(\d+)$/.exec(local) ?? [];
	if (stem === undefined || Number(first) > Number(last) || Number(last) - Number(first) > 999) return null;
	const labels: string[] = [];
	for (let number = Number(first); number <= Number(last); number++) labels.push(`${stem}${number}`);
	return labels;
}

/** Writes labels that follow one another as a range again. */
function joinRanges(labels: string[]): string[] {
	const pieces: string[] = [];
	let run: { stem: string; first: number; last: number } | null = null;
	const close = (): void => {
		if (run) pieces.push(run.first === run.last ? `${run.stem}${run.first}` : `${run.stem}${run.first}~${run.last}`);
		run = null;
	};
	for (const label of labels) {
		const [, stem, digits] = /^([^]*?)(\d+)$/.exec(label) ?? [];
		if (stem === undefined) {
			close();
			pieces.push(label);
		} else if (run && run.stem === stem && Number(digits) === run.last + 1) {
			run.last++;
		} else {
			close();
			run = { stem, first: Number(digits), last: Number(digits) };
		}
	}
	close();
	return pieces;
}
