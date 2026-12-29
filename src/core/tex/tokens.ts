/** Splits LaTeX source into commands (`\alpha`, `\\`, `\ `) and single characters. */
export function tokenize(source: string): string[] {
	return source.match(/\\(?:[A-Za-z]+|[^])|[^]/g) ?? [];
}

/** Commands that only make a gap, such as `\;`. */
export function isGap(token: string): boolean {
	return /^\\(?:[,:;!> ]|quad|qquad|enspace|thinspace|medspace|thickspace|negthinspace)$/.test(token);
}

/** Commands that take the next character as a bracket, such as `\left`. */
export function takesBracket(token: string): boolean {
	return /^\\(?:left|right|middle|[bB]igg?[lmr]?)$/.test(token);
}

/** The brackets of a formula, and what closes each. `{}` only groups, so it is not one of them. */
export const CLOSING_OF: ReadonlyMap<string, string> = new Map([
	['(', ')'],
	['[', ']'],
	['\\{', '\\}'],
	['\\lbrack', '\\rbrack'],
	['\\lbrace', '\\rbrace'],
	['\\langle', '\\rangle'],
	['\\lvert', '\\rvert'],
	['\\lVert', '\\rVert'],
	['\\lfloor', '\\rfloor'],
	['\\lceil', '\\rceil'],
	['\\ulcorner', '\\urcorner'],
]);
export const CLOSING: ReadonlySet<string> = new Set(CLOSING_OF.values());

/**
 * Whether a bracket or a group opens with a token: `(`, `\{`, `{`, and any sign after `\left`.
 * @param before The token in front of it.
 */
export function isOpening(token: string, before: string): boolean {
	if (/^\\(?:left|[bB]igg?l)$/.test(before)) return true;
	if (/^\\(?:right|middle|[bB]igg?[mr])$/.test(before)) return false;
	return token === '{' || CLOSING_OF.has(token);
}

/** A length as MathJax reads it, such as `0.5em`. */
const LENGTH = String.raw`[-+]?(?:\d+(?:[.,]\d*)?|[.,]\d+)\s*(?:em|ex|pt|pc|px|mu|mm|cm|in)`;

/** Whether MathJax takes this as a length. */
export function isLength(text: string): boolean {
	return new RegExp(String.raw`^\s*${LENGTH}\s*$`).test(text);
}

/**
 * How a row ends: `\\`, with a `*` and a gap such as `[0.5em]` right behind it.
 *
 * MathJax takes a `[` for the gap only when nothing stands between, so in `\\ [x]` the next row
 * starts with a bracket. A `[` right behind `\\` that holds no length is a bracket as well.
 */
export const ROW_BREAK = String.raw`\\\\\*?(?:\[\s*${LENGTH}\s*\])?`;

const ROW_BREAK_AT_START = new RegExp(`^${ROW_BREAK}`);

/** Where the row break ends that a text starts with, or 0. */
export function rowBreakAtStart(text: string): number {
	return ROW_BREAK_AT_START.exec(text)?.[0].length ?? 0;
}

/** The same at the end of a text. It begins behind an even number of backslashes: `\\\[` is `\\` and `\[`. */
const ROW_BREAK_AT_END = new RegExp(String.raw`(?<=(?:^|[^\\])(?:\\\\)*)${ROW_BREAK}$`);

/** Where the row break begins that a text ends with, or -1. */
export function rowBreakAtEnd(text: string): number {
	return ROW_BREAK_AT_END.exec(text)?.index ?? -1;
}

/**
 * Number of spaces at the end of a text. The space of `\ ` is part of that command, so it is
 * not one of them.
 */
export function spacesAtEnd(text: string): number {
	const spaces = /[ \t]*$/.exec(text)?.[0].length ?? 0;
	const backslashes = /\\*$/.exec(text.slice(0, text.length - spaces))?.[0].length ?? 0;
	return backslashes % 2 === 1 && text[text.length - spaces] === ' ' ? spaces - 1 : spaces;
}

/** The text without the spaces at its end. */
export function dropSpaces(text: string): string {
	return text.slice(0, text.length - spacesAtEnd(text));
}

/** The text without the one space at its end. */
export function dropSpace(text: string): string {
	return text.endsWith(' ') && spacesAtEnd(text) > 0 ? text.slice(0, -1) : text;
}

/** The start of an environment with its arguments, at the end of a text. */
const BEGIN_AT_END = /\\begin\{[^{}]*\}(?:\[[^\]]*\]|\{[^{}]*\})*$/;

/**
 * Whether a formula stands right before the end of a line or row. Not so where nothing stands
 * yet, and behind a gap, a cell or row mark, an opening bracket or the start of an environment.
 */
export function endsFormula(text: string): boolean {
	const tokens = tokenize(text).filter((token) => token.trim() !== '');
	const last = tokens[tokens.length - 1];
	if (last === undefined || last === '&' || isGap(last) || isOpening(last, tokens[tokens.length - 2] ?? '')) return false;
	const written = text.trimEnd();
	return rowBreakAtEnd(written) < 0 && !BEGIN_AT_END.test(written);
}
