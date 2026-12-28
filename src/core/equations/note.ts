/** Finds the block formulas and the headings of a note. */
import { lineMarks, nextLineStart, quoteDepth, quotePrefixLength } from '../tex/lines';

export interface Heading {
	kind: 'heading';
	line: number;
	/** 1 for `#`, 2 for `##`, and so on. */
	level: number;
}

export interface BlockFormula {
	kind: 'formula';
	/** The lines of the opening and of the closing `$$`. */
	firstLine: number;
	lastLine: number;
	/** Where the opening `$$` starts in its line, and where the closing `$$` ends in its line. */
	from: number;
	to: number;
	/** Whether nothing else stands on its lines but the marks of a callout or a list item. */
	isAlone: boolean;
	/** What a new line of it starts with, such as the `> ` of a callout. */
	lineStart: string;
}

export interface Note {
	lines: string[];
	/** In the order of the note. */
	parts: (Heading | BlockFormula)[];
	/** The line of a `$$` that is never closed. */
	unclosed: number | null;
}

interface Fence {
	char: string;
	length: number;
}

/**
 * Formulas and headings in code, in comments (`%%`, `<!-- -->`) and in the properties at the top
 * are left out, and so are the formulas of a footnote.
 */
export function readNote(text: string): Note {
	const lines = text.split('\n');
	const parts: Note['parts'] = [];
	let state: 'text' | 'comment' | 'html' | 'formula' = 'text';
	let fence: Fence | null = null;
	let open = { line: 0, column: 0, inFootnote: false };
	let inFootnote = false;
	/** Whether an empty line has come since the footnote started. */
	let afterGap = false;

	for (let index = propertiesEnd(lines); index < lines.length; index++) {
		const line = lines[index] ?? '';
		if (state === 'text') {
			// A footnote goes on to the next empty line, and beyond it over indented lines.
			if (/^\[\^[^\]\s]+\]:/.test(line)) [inFootnote, afterGap] = [true, false];
			else if (line.trim() === '') afterGap = true;
			else if (afterGap && !/^(?: {4}|\t)/.test(line)) inFootnote = false;
			if (fence) {
				if (closesFence(line, fence)) fence = null;
				continue;
			}
			fence = fenceAt(line);
			if (fence) continue;
			const heading = /^ {0,3}(#{1,6})(?:[ \t]|$)/.exec(line);
			if (heading) parts.push({ kind: 'heading', line: index, level: heading[1]?.length ?? 1 });
		}

		let column = 0;
		while (column < line.length) {
			if (state === 'comment' || state === 'html') {
				const mark = state === 'comment' ? '%%' : '-->';
				const end = line.indexOf(mark, column);
				if (end < 0) break;
				state = 'text';
				column = end + mark.length;
			} else if (state === 'formula') {
				const end = dollarsAfter(line, column);
				if (end < 0) break;
				state = 'text';
				column = end + 2;
				if (!open.inFootnote) parts.push(formulaBetween(lines, open, index, column));
			} else if (line.startsWith('\\', column)) {
				column += 2;
			} else if (line.startsWith('`', column)) {
				column = codeEnd(line, column);
			} else if (line.startsWith('%%', column)) {
				state = 'comment';
				column += 2;
			} else if (line.startsWith('<!--', column)) {
				state = 'html';
				column += 4;
			} else if (line.startsWith('$$', column)) {
				state = 'formula';
				open = { line: index, column, inFootnote };
				column += 2;
			} else if (line.startsWith('$', column)) {
				column = inlineFormulaEnd(line, column);
			} else {
				column++;
			}
		}
	}
	return { lines, parts, unclosed: state === 'formula' ? open.line : null };
}

/** What stands between the `$$` of a formula, without the marks of a callout or the indentation of a list item. */
export function formulaTex(lines: readonly string[], { firstLine, lastLine, from, to, lineStart }: BlockFormula): string {
	const first = lines[firstLine] ?? '';
	if (firstLine === lastLine) return first.slice(from + 2, to - 2).trim();
	const depth = quoteDepth(first);
	const bare = (line: string): string =>
		line.slice(line.startsWith(lineStart) ? lineStart.length : quotePrefixLength(line, depth));
	const between = lines.slice(firstLine + 1, lastLine).map(bare);
	const last = bare((lines[lastLine] ?? '').slice(0, to - 2));
	return [first.slice(from + 2), ...between, last].join('\n').trim();
}

/** The first line after the properties (frontmatter). */
export function propertiesEnd(lines: string[]): number {
	if (lines[0]?.trimEnd() !== '---') return 0;
	const end = lines.findIndex((line, index) => index > 0 && /^(?:---|\.\.\.)\s*$/.test(line));
	return end < 0 ? 0 : end + 1;
}

/** The fence that opens a code block on this line. */
export function fenceAt(line: string): Fence | null {
	const [, run = '', info = ''] = /^(`{3,}|~{3,})([^]*)$/.exec(line.slice(lineMarks(line).length)) ?? [];
	if (run === '' || (run.startsWith('`') && info.includes('`'))) return null;
	return { char: run.charAt(0), length: run.length };
}

export function closesFence(line: string, { char, length }: Fence): boolean {
	const run = /^(`{3,}|~{3,})\s*$/.exec(line.slice(lineMarks(line).length))?.[1] ?? '';
	return run.startsWith(char) && run.length >= length;
}

/** Where the `$$` that closes a formula starts, or -1. `\$` is a dollar sign of the formula. */
function dollarsAfter(line: string, column: number): number {
	for (let at = line.indexOf('$$', column); at >= 0; at = line.indexOf('$$', at + 1)) {
		const slashes = /\\*$/.exec(line.slice(column, at))?.[0].length ?? 0;
		if (slashes % 2 === 0) return at;
	}
	return -1;
}

/** Where inline code that starts at the column ends. Backticks without a partner are plain text. */
export function codeEnd(line: string, column: number): number {
	const run = /^`+/.exec(line.slice(column))?.[0] ?? '`';
	const start = column + run.length;
	for (let at = line.indexOf(run, start); at >= 0; at = line.indexOf(run, at + 1)) {
		if (line.charAt(at - 1) !== '`' && line.charAt(at + run.length) !== '`') return at + run.length;
	}
	return start;
}

/** Where an inline formula `$...$` that starts at the column ends. A lone `$` is plain text. */
function inlineFormulaEnd(line: string, column: number): number {
	const end = line.indexOf('$', column + 1);
	const isFormula = end > column + 1 && !/\s/.test(line.charAt(column + 1)) && !/[\s\\]/.test(line.charAt(end - 1));
	return isFormula ? end + 1 : column + 1;
}

function formulaBetween(
	lines: string[],
	open: { line: number; column: number },
	lastLine: number,
	to: number,
): BlockFormula {
	const first = lines[open.line] ?? '';
	const before = first.slice(0, open.column);
	const isAlone = before === lineMarks(first) && (lines[lastLine] ?? '').slice(to).trim() === '';
	return { kind: 'formula', firstLine: open.line, lastLine, from: open.column, to, isAlone, lineStart: nextLineStart(first) };
}
