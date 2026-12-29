export interface Range {
	from: number;
	to: number;
}

/** A part of a formula that MathJax does not read as formula. */
export interface Unread extends Range {
	/** `%` for a comment, `\verb` for text that MathJax shows as it is. */
	mark: '%' | '\\verb';
	/** Whether what is typed at its end belongs to it: a comment, or a `\verb` whose text is not closed. */
	isOpen: boolean;
}

/**
 * What MathJax does not read as formula: comments, and `\verb` with the text that it shows as it is.
 *
 * A comment goes from `%` to the end of its line. In the argument of a command it ends before the
 * `}` that closes the argument: MathJax takes an argument by counting braces, before it reads what
 * is inside, so the `%` of `\text{50% of}` does not hide the brace behind it.
 */
export function unreadParts(source: string): Unread[] {
	if (!source.includes('%') && !source.includes('\\verb')) return [];
	const parts: Unread[] = [];
	/** For each open brace, whether it is taken by counting: an argument, and any brace in one. */
	const open: boolean[] = [];
	/** Whether a brace that opens here holds an argument: behind a command, its option or its last argument. */
	let isArgument = false;
	for (let pos = 0; pos < source.length; pos++) {
		const char = source.charAt(pos);
		if (char === '%') {
			const end = commentEnd(source, pos + 1, open[open.length - 1] ?? false);
			parts.push({ from: pos, to: end, mark: '%', isOpen: true });
			pos = end - 1;
		} else if (char === '\\') {
			const verbatim = verbatimAt(source, pos);
			if (verbatim) parts.push(verbatim);
			COMMAND.lastIndex = pos;
			isArgument = !verbatim && /[A-Za-z]/.test(source.charAt(pos + 1));
			pos = (verbatim?.to ?? pos + (COMMAND.exec(source)?.[0].length ?? 1)) - 1;
		} else if (char === '{') {
			open.push(isArgument || (open[open.length - 1] ?? false));
			isArgument = false;
		} else if (char === '}') {
			isArgument = open.pop() ?? false;
		} else if (char.trim() !== '') {
			isArgument = char === ']';
		}
	}
	return parts;
}

/** A command with a name of letters, or a backslash with the sign behind it. */
const COMMAND = /\\(?:[A-Za-z]+|[^])?/y;

function commentEnd(source: string, start: number, inArgument: boolean): number {
	const lineEnd = source.indexOf('\n', start);
	const end = lineEnd < 0 ? source.length : lineEnd;
	if (!inArgument) return end;
	/** Braces that the comment itself opens. */
	let open = 0;
	for (let pos = start; pos < end; pos++) {
		const char = source.charAt(pos);
		if (char === '{') open++;
		else if (char === '}' && --open < 0) return pos;
		else if (char === '\\') pos++;
	}
	return end;
}

const VERB = /\\verb(?![A-Za-z])\s*/y;

/**
 * `\verb|...|` as a whole. Any sign can be the mark around the text, also behind spaces. Where the
 * text is not closed, MathJax refuses the formula. Here it goes to the end of the line of `\verb`,
 * as long as it is being typed.
 */
function verbatimAt(source: string, pos: number): Unread | null {
	VERB.lastIndex = pos;
	const text = pos + (VERB.exec(source)?.[0].length ?? 0);
	if (text === pos) return null;
	const end = text < source.length ? source.indexOf(source.charAt(text), text + 1) : -1;
	if (end >= 0) return { from: pos, to: end + 1, mark: '\\verb', isOpen: false };
	const lineEnd = source.indexOf('\n', pos);
	return { from: pos, to: lineEnd < 0 ? source.length : lineEnd, mark: '\\verb', isOpen: true };
}

/** Stands for a character of a `\verb`: something is there, and it is no formula. */
export const VERBATIM = '\uFFFC';

/**
 * The formula as MathJax reads it: spaces in place of a comment, where nothing is, and `VERBATIM`
 * in place of a `\verb` with its text. Lengths and positions stay. Everything that reads a formula
 * reads it this way, so that all agree on what a comment is.
 */
export function maskUnread(source: string): string {
	let masked = '';
	let done = 0;
	for (const { from, to, mark } of unreadParts(source)) {
		masked += source.slice(done, from) + source.slice(from, to).replace(/[^\n]/g, mark === '%' ? ' ' : VERBATIM);
		done = to;
	}
	return masked + source.slice(done);
}

/** The part that holds a position, where what is typed stays as it is. */
export function unreadAt(source: string, pos: number): Unread | null {
	return unreadParts(source).find(({ from, to, isOpen }) => from < pos && (pos < to || (pos === to && isOpen))) ?? null;
}

/**
 * Splits LaTeX source into commands (`\alpha`, `\\`, `\ `) and single characters, as MathJax reads
 * it: a comment comes as spaces, and a `\verb` as `VERBATIM`.
 */
export function tokenize(source: string): string[] {
	return maskUnread(source).match(/\\(?:[A-Za-z]+|[^])|[^]/g) ?? [];
}

/** Commands that only make a gap, such as `\;`. */
export function isGap(token: string): boolean {
	return /^\\(?:[,:;!> ]|quad|qquad|enspace|thinspace|medspace|thickspace|negthinspace)$/.test(token);
}

/** Commands that take the next character as a bracket, such as `\left`. */
export function takesBracket(token: string): boolean {
	return /^\\(?:left|right|middle|[bB]igg?[lmr]?)$/.test(token);
}

/** Long arrows with labels, as in `\xrightarrow[below]{above}`. */
export function isLongArrow(command: string): boolean {
	return /^\\x(?:[A-Za-z]*(?:arrow|harpoon(?:up|down|s))|mapsto|longequal|tofrom)$/.test(command);
}

/** Commands behind which `[` starts an option. MathJax ends it at the first `]` outside braces. */
export function takesOption(command: string): boolean {
	return isLongArrow(command) || /^\\(?:sqrt|cfrac|smash)$/.test(command);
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
 * How a row ends: `\\`, with a `*` and a gap such as `[0.5em]` right behind it. Brackets with
 * nothing in them are a gap as well.
 *
 * MathJax takes a `[` for the gap only when nothing stands between, so in `\\ [x]` the next row
 * starts with a bracket. A `[` right behind `\\` that holds anything but a length makes MathJax
 * refuse the formula. Here it is read as a bracket of the next row.
 */
const ROW_BREAK = String.raw`\\\\\*?(?:\[\s*${LENGTH}\s*\]|\[\])?`;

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
