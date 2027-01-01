/** Finds the row above the current one, for what is typed at the start of a row. */
import { quotePrefixLength } from '../text/lines';
import { scanTex } from './scan';
import { rowBreakAtEnd } from './tokens';

export interface RowAbove {
	/** Where its first sign stands in the source. */
	start: number;
	/** Number of `&` in it. */
	cells: number;
}

/**
 * The row before the one that the source ends in, in the same environment.
 *
 * @param source The formula from its start up to a position in a row.
 * @param depth Number of `>` marks of a callout that each line starts with.
 * @returns `null` in the first row, and where the row above is empty.
 */
export function rowAbove(source: string, depth: number): RowAbove | null {
	const current = scanTex(source, source.length);
	if (current.environments.length === 0) return null;
	const end = rowBreakAtEnd(source.slice(0, current.rowStart));
	if (end < 0) return null;

	const { rowStart, cellsBefore } = scanTex(source, end);
	let start = rowStart;
	for (;;) {
		start += /^[ \t]*/.exec(source.slice(start, end))?.[0].length ?? 0;
		if (source[start] !== '\n') break;
		const line = source.slice(start + 1, end).split('\n')[0] ?? '';
		start += 1 + quotePrefixLength(line, depth);
	}
	return start < end ? { start, cells: cellsBefore } : null;
}
