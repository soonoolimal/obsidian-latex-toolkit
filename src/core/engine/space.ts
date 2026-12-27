/**
 * Answers the one question of docs/editing-rules.md 4.3:
 * is a space needed between what is on the left and what is on the right?
 */
import { operatorClass, type OperatorClass } from '../tex/classes';
import { isGap, tokenize } from '../tex/tokens';

/** Where the cursor is, as far as `&` is concerned. `null` where `&` separates nothing. */
export type Cells = 'matrix' | 'aligned' | null;

/** Commands that lay out a formula and are kept apart from it. */
const LAYOUT = ['\\\\', '\\qquad', '\\tag', '\\notag'];

/** Commands that put a note on a symbol: `\overset{(a)}{=}` is as much a relation as `=`. */
const NOTED = ['\\overset', '\\underset', '\\stackrel'];

/**
 * @param left The current line up to this point, with any spaces at its end.
 * @param right What follows.
 */
export function needsSpace(left: string, right: string, cells: Cells): boolean {
	const before = tokenize(left);
	while (/^\s$/.test(before[before.length - 1] ?? '')) before.pop();
	const last = before[before.length - 1];
	const next = tokenize(right)[0];
	if (last === undefined || next === undefined) return false;

	if (last === '\\ ') return true;
	if (/^\\[A-Za-z]/.test(last) && /^[A-Za-z]/.test(next)) return true;
	if (cells === 'matrix' && last === '&') return true;
	if (cells === 'aligned' && followsAlignedOperator(before, next)) return true;
	return (LAYOUT.includes(next) || (cells !== null && next === '&')) && endsFormula(left.trimEnd(), last);
}

export function cellsOf(environment: string | null): Cells {
	if (environment === null) return null;
	return /^(?:.*matrix\*?|d?array)$/.test(environment) ? 'matrix' : 'aligned';
}

/** After `&=` or `&+`, but not between the two signs of `&:=`. */
function followsAlignedOperator(before: string[], next: string): boolean {
	const last = lastOperator(before);
	if (!last) return false;
	if (last.kind === 'binary') return before[last.start - 1] === '&';

	if (operatorClass(next) === 'relation') return false;
	let start = last.start;
	for (;;) {
		while (before[start - 1] === ' ') start--;
		const operator = lastOperator(before.slice(0, start));
		if (operator?.kind !== 'relation') return before[start - 1] === '&';
		start = operator.start;
	}
}

/** The operator at the end of the tokens. */
function lastOperator(tokens: string[]): { start: number; kind: OperatorClass } | null {
	let start = tokens.length - 1;
	let symbol = tokens[start] ?? '';
	if (symbol === '}') {
		// `\overset{(a)}{=}`: skip back over both arguments.
		const inner = openingBrace(tokens, start);
		const note = openingBrace(tokens, inner - 1);
		if (note < 1 || !NOTED.includes(tokens[note - 1] ?? '') || start - inner !== 2) return null;
		symbol = tokens[inner + 1] ?? '';
		start = note - 1;
	}
	const kind = operatorClass(symbol);
	if (!kind) return null;
	if (tokens[start - 1] === '\\not') start--;
	return { start, kind };
}

/** Index of the `{` that matches the `}` at `end`, or -1. */
function openingBrace(tokens: string[], end: number): number {
	if (tokens[end] !== '}') return -1;
	let depth = 0;
	for (let index = end; index >= 0; index--) {
		if (tokens[index] === '}') depth++;
		if (tokens[index] === '{' && --depth === 0) return index;
	}
	return -1;
}

/** Whether there is a formula right before, and not a gap, a cell or row mark, or an opening. */
function endsFormula(left: string, last: string): boolean {
	if (last === '&' || last === '{' || last === '\\\\' || isGap(last)) return false;
	return !/(?:\\begin\{[^{}]*\}(?:\[[^\]]*\]|\{[^{}]*\})*|\\\\\*?\[[^\]]*\])$/.test(left);
}
