/**
 * Inline code and inline formulas of a line of text. The numbering, the citations and the captions
 * all read a line here, so they agree on what is code and what is a formula.
 */

export interface Inline {
	kind: 'code' | 'formula';
	/** Where it starts and ends in the line, with its marks. */
	from: number;
	to: number;
}

/**
 * The inline code and the inline formulas of a line, in their order. Whichever starts first holds
 * what follows, so a dollar sign in code opens no formula.
 */
export function inlines(line: string): Inline[] {
	const found: Inline[] = [];
	for (let column = 0; column < line.length; ) {
		const { kind, end } = partAt(line, column);
		if (kind) found.push({ kind, from: column, to: end });
		column = end;
	}
	return found;
}

/** The line with `x` in place of its inline code and its inline formulas. */
export function withoutInlines(line: string): string {
	let plain = line;
	for (const { from, to } of inlines(line)) plain = plain.slice(0, from) + 'x'.repeat(to - from) + plain.slice(to);
	return plain;
}

/** Where what starts at a column of a line ends: code, a formula, or else one piece of plain text. */
export function inlineEnd(line: string, column: number): number {
	return partAt(line, column).end;
}

/**
 * A backslash makes plain text of the character behind it, and `$$` is the mark of a block
 * formula. Marks that nothing closes are plain text too.
 */
function partAt(line: string, column: number): { kind?: Inline['kind']; end: number } {
	if (line.startsWith('\\', column)) return { end: Math.min(column + 2, line.length) };
	if (line.startsWith('$$', column)) return { end: column + 2 };
	if (line.startsWith('`', column)) {
		const run = /^`+/.exec(line.slice(column))?.[0] ?? '`';
		const end = codeEnd(line, column + run.length, run);
		return end < 0 ? { end: column + run.length } : { kind: 'code', end };
	}
	const end = line.startsWith('$', column) ? formulaEnd(line, column + 1) : -1;
	return end < 0 ? { end: column + 1 } : { kind: 'formula', end };
}

/** Inline code ends with as many backticks as it starts with. */
function codeEnd(line: string, start: number, run: string): number {
	for (let at = line.indexOf(run, start); at >= 0; at = line.indexOf(run, at + 1)) {
		if (line.charAt(at - 1) !== '`' && line.charAt(at + run.length) !== '`') return at + run.length;
	}
	return -1;
}

/**
 * An inline formula starts and ends without a space, so two prices in a line are no formula. `\$`
 * is a dollar sign of the formula.
 */
function formulaEnd(line: string, start: number): number {
	let end = start;
	while (end < line.length && line.charAt(end) !== '$') end += line.charAt(end) === '\\' ? 2 : 1;
	const isFormula = end < line.length && end > start && !/\s/.test(line.charAt(start)) && !/\s/.test(line.charAt(end - 1));
	return isFormula ? end + 1 : -1;
}
