/** Shows `\\` as `\\[0.5em]` (docs/features.md 8.1). */
import { ROW_BREAK } from '../tex/tokens';

export interface RowGap {
	/** A length such as `0.5em`. */
	size: string;
	/** Names of environments without `*`. */
	environments: ReadonlySet<string>;
}

/** What matters for finding the environment of a `\\`. The rest is skipped. */
const PIECE = new RegExp(String.raw`%[^\n]*|\\(begin|end)\s*\{([^{}]*)\}|${ROW_BREAK}|\\[^]|[{}]`, 'g');

/** Nothing comes after the last `\\` of an environment. */
const IS_LAST = /^\s*(?:%[^\n]*(?:\n\s*|$))*(?:\\end\b|$)/;

export function widenRows(tex: string, { size, environments }: RowGap): string {
	/** What is open: the name of an environment, or `null` for `{}`. */
	const open: (string | null)[] = [];
	return tex.replace(PIECE, (piece: string, edge: string | undefined, name: string, index: number) => {
		if (edge === 'begin') open.push(name.replace(/\*$/, ''));
		else if (piece === '{') open.push(null);
		else if (edge === 'end' || piece === '}') open.pop();
		else if (piece.startsWith('\\\\') && environments.has(open[open.length - 1] ?? '')) {
			const hasGap = piece.endsWith(']');
			if (!hasGap && !IS_LAST.test(tex.slice(index + piece.length))) return `${piece}[${size}]`;
		}
		return piece;
	});
}

/** The environments with rows where the MathJax of Obsidian takes a gap. */
export const ENVIRONMENTS = [
	...['align', 'gather', 'cases', 'aligned', 'gathered', 'split', 'multline', 'alignat', 'alignedat', 'flalign', 'eqnarray'],
	...['matrix', 'pmatrix', 'bmatrix', 'Bmatrix', 'vmatrix', 'Vmatrix', 'smallmatrix', 'array'],
];

/** Reads `align gather`. A `*` or a backslash that was typed too does not matter. */
export function readEnvironments(list: string): Set<string> {
	return new Set(list.match(/[A-Za-z]+/g) ?? []);
}
