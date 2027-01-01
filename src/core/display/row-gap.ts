/** Shows `\\` as `\\[0.5em]` (docs/features.md 8.1). */
import { maskUnread, takesOption } from '../tex/tokens';

export interface RowGap {
	/** A length such as `0.5em`. */
	size: string;
	/** Names of environments without `*`. */
	environments: ReadonlySet<string>;
}

/** What matters for finding the environment of a `\\`. The rest is skipped. */
const PIECE = /\\(begin|end)\s*\{([^{}]*)\}|\\\\\*?|(\\[A-Za-z]+)\s*\[|\\[^]|[{}\]]/g;

/** What is open besides environments, which stand by their names. No name holds a brace. */
const BRACE = '{';
const OPTION = '{[';

/** Nothing comes after the last `\\` of an environment. */
const IS_LAST = /^\s*(?:\\end\b|$)/;

export function widenRows(tex: string, { size, environments }: RowGap): string {
	const read = maskUnread(tex);
	const open: string[] = [];
	let widened = '';
	let done = 0;
	for (const { 0: piece, 1: edge, 2: name = '', 3: command, index } of read.matchAll(PIECE)) {
		const top = open[open.length - 1];
		if (edge === 'begin') open.push(name.replace(/\*$/, ''));
		else if (edge === 'end') closeEnvironment(open);
		else if (piece === '{') open.push(BRACE);
		else if (piece === '}') closeBrace(open);
		else if (command !== undefined && takesOption(command)) open.push(OPTION);
		else if (piece === ']' && top === OPTION) open.pop();
		else if (piece.startsWith('\\\\') && environments.has(top ?? '')) {
			const end = index + piece.length;
			// A `[` right behind is the gap of this row. MathJax refuses it when it holds no length.
			if (read.charAt(end) === '[' || IS_LAST.test(read.slice(end))) continue;
			// The `]` of a gap would end an option that is open around the row, unless braces stand between.
			if (open.lastIndexOf(OPTION) > open.lastIndexOf(BRACE)) continue;
			widened += `${tex.slice(done, end)}[${size}]`;
			done = end;
		}
	}
	return widened + tex.slice(done);
}

/** A `}` closes the innermost brace with the options still open in it, but no environment. */
function closeBrace(open: string[]): void {
	const index = open.lastIndexOf(BRACE);
	if (index >= 0 && open.slice(index + 1).every((inner) => inner === OPTION)) open.length = index;
}

/** An `\end` closes the innermost environment, with the braces and options still open in it. */
function closeEnvironment(open: string[]): void {
	let index = open.length - 1;
	while (index > 0 && (open[index] === BRACE || open[index] === OPTION)) index--;
	open.length = Math.max(0, index);
}

/**
 * The environments with rows where the MathJax of Obsidian takes a gap, in the order in which the
 * settings screen offers them: an environment next to its like.
 */
export const ENVIRONMENTS = [
	...['align', 'aligned', 'alignat', 'alignedat', 'flalign', 'gather', 'gathered', 'multline', 'split', 'eqnarray'],
	...['cases', 'matrix', 'pmatrix', 'bmatrix', 'Bmatrix', 'vmatrix', 'Vmatrix', 'smallmatrix', 'array'],
];

/** Reads `align gather`. What stands between the names, such as a comma or a `*`, does not matter. */
export function readEnvironments(list: string): Set<string> {
	return new Set(list.match(/[A-Za-z]+/g) ?? []);
}
