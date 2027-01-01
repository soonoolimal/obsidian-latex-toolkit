/** Follows brackets that are open at a position to where they close. */
import { CLOSING, CLOSING_OF, maskUnread, takesBracket, tokenize } from './tokens';

/** `brace` is `{`, `left` is `\left` with its bracket, and `bracket` any other one. */
export type Bracket = 'brace' | 'left' | 'bracket';

/** The brackets that are still open at the end, outermost first. */
export function openBrackets(source: string): Bracket[] {
	const open: Bracket[] = [];
	const tokens = tokenize(source);
	for (let index = 0; index < tokens.length; index++) index += follow(open, tokens, index);
	return open;
}

/**
 * Length of `after` up to the place where `isDone` is true, or `null` when the cell ends first.
 * @param before The row up to the position.
 * @param isDone Gets the brackets that are open there and the token that follows.
 */
export function closingAfter(
	before: string,
	after: string,
	isDone: (open: Bracket[], next: string) => boolean,
): number | null {
	// The two are parts of one text: a comment in `after` may end at a brace that `before` opens.
	const read = maskUnread(before + after);
	const open = openBrackets(read.slice(0, before.length));
	const outside = open.length;
	const tokens = tokenize(read.slice(before.length));
	let length = 0;
	let environments = 0;
	let isScript = false;
	for (let index = 0; index < tokens.length; index++) {
		const token = tokens[index] ?? '';
		if (token === '\\begin') environments++;
		if (token === '\\end' && environments-- === 0) return null;
		if (environments === 0 && open.length <= outside && (token === '&' || token === '\\\\')) return null;
		// A script still needs its symbol, which stands on the same line.
		if (isScript && token === '\n') return null;
		isScript = /^[_^]$/.test(token) || (isScript && /^[ \t]$/.test(token));
		const extra = follow(open, tokens, index);
		length += tokens.slice(index, index + extra + 1).join('').length;
		index += extra;
		if (!isScript && isDone(open, tokens[index + 1] ?? '')) return length;
	}
	return null;
}

/** Opens or closes a bracket. Returns how many tokens after this one belong to it. */
function follow(open: Bracket[], tokens: string[], index: number): number {
	const token = tokens[index] ?? '';
	if (token === '\\left') open.push('left');
	else if (token === '\\right') close(open, 'left');
	else if (token === '{') open.push('brace');
	else if (token === '}') close(open, 'brace');
	else if (CLOSING_OF.has(token)) open.push('bracket');
	else if (CLOSING.has(token) && open[open.length - 1] === 'bracket') open.pop();
	return takesBracket(token) && index + 1 < tokens.length ? 1 : 0;
}

/** Closes the last one of a kind, with everything that was left open in it. */
function close(open: Bracket[], kind: Bracket): void {
	const index = open.lastIndexOf(kind);
	if (index >= 0) open.length = index;
}
