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

export function annotationPrefix({ environment, braceDepth, cellsBefore, row }: Spot): string {
	const isPaired = environment !== null && braceDepth === 0 && PAIRED.test(environment);
	const tokens = tokenize(row).filter((token) => token.trim() !== '');
	const last = tokens[tokens.length - 1];
	if (last === undefined) return isPaired ? '&\\qquad' : '';
	if (last === '&' && tokens.length === 1) return isPaired ? '\\qquad' : '';
	// The column of the note is there already, or a gap in front of it, or there is no formula yet.
	if (last === '&' || isGap(last) || /^\\?[{([]$/.test(last)) return '';

	if (isPaired && cellsBefore <= 1) return '&&';
	if (isCases(environment) && braceDepth === 0 && cellsBefore === 0) return '&';
	return '\\qquad';
}

/** What stands before and after `if` was typed, for the settings screen. */
export function annotationExamples(): { result: string; place: string }[] {
	const spots = [
		{ environment: 'align', row: 'x ', place: 'in align, aligned, alignat and flalign, behind a formula' },
		{ environment: 'align', row: '', place: 'in these, at the start of a row' },
		{ environment: 'cases', row: 'x ', place: 'in cases, behind a value' },
		{ environment: null, row: 'x ', place: 'anywhere else, behind a formula' },
	];
	return spots.map(({ environment, row, place }) => {
		const prefix = annotationPrefix({ environment, row, braceDepth: 0, cellsBefore: 0 });
		return { result: `${row}${prefix}\\text{if }`, place };
	});
}

export function isCases(environment: string | null): boolean {
	return environment !== null && CASES.test(environment);
}
