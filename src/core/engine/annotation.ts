/** What goes in front of a note such as `\text{where }` (docs/editing-rules.md 3.6). */
import { isGap, tokenize } from '../tex/tokens';

/** The place of a piece in its environment. */
export interface Spot {
	/** The innermost environment, or `null` in a formula without one. */
	environment: string | null;
	/** Number of open `{` in it. */
	braceDepth: number;
	/** Number of `&` before the piece in its row. */
	cellsBefore: number;
	/** The row up to the piece, which may take several lines. */
	row: string;
}

/** Environments with pairs of columns, where `&&` starts the next pair. */
const PAIRED = /^(?:align(?:ed|at|edat)?|flalign|xalignat)\*?$/;
const CASES = /^[dr]*cases\*?$/;

/** What a note on a row of its own starts with. The row above must start with `&` to stand in line with it. */
export const ROW_INDENT = '&\\qquad';

export function annotationPrefix(spot: Spot): string {
	const { environment, braceDepth, cellsBefore, row } = spot;
	const isPaired = hasPairs(spot);
	const tokens = tokenize(row).filter((token) => token.trim() !== '');
	const last = tokens[tokens.length - 1];
	if (last === undefined) return isPaired ? ROW_INDENT : '';
	if (last === '&' && tokens.length === 1) return isPaired ? '\\qquad' : '';
	// The column of the note is there already, or a gap in front of it, or there is no formula yet.
	if (last === '&' || isGap(last) || /^\\?[{([]$/.test(last)) return '';

	if (isPaired && cellsBefore <= 1) return '&&';
	if (isCases(environment) && braceDepth === 0 && cellsBefore === 0) return '&';
	return '\\qquad';
}

/** Whether the piece is the first thing in a row of an environment with pairs of columns. */
export function opensRow(spot: Spot): boolean {
	return hasPairs(spot) && spot.row.trim() === '';
}

function hasPairs({ environment, braceDepth }: Spot): boolean {
	return environment !== null && braceDepth === 0 && PAIRED.test(environment);
}

export function isCases(environment: string | null): boolean {
	return environment !== null && CASES.test(environment);
}
