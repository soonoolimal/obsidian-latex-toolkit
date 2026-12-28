/** Shows `\\` as `\\[0.5em]` (docs/features.md 6.1). */
import { ROW_GAP } from '../tex/scan';

export interface RowGap {
	/** A length such as `0.5em`. */
	size: string;
	/** Names of environments without `*`. */
	environments: ReadonlySet<string>;
}

/** What matters for finding the environment of a `\\`. The rest is skipped. */
const PIECE = /%[^\n]*|\\(begin|end)\s*\{([^{}]*)\}|\\\\\*?|\\[^]|[{}]/g;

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
			const after = tex.slice(index + piece.length);
			if (!ROW_GAP.test(after) && !IS_LAST.test(after)) return `${piece}[${size}]`;
		}
		return piece;
	});
}

/** The environments with rows where the MathJax of Obsidian takes a gap, for the settings screen. */
export const ENVIRONMENTS = {
	Equations: ['align', 'gather', 'multline', 'alignat', 'flalign', 'eqnarray'],
	'Parts of equations': ['cases', 'aligned', 'gathered', 'split', 'alignedat'],
	Matrices: ['matrix', 'pmatrix', 'bmatrix', 'Bmatrix', 'vmatrix', 'Vmatrix', 'smallmatrix', 'array'],
};

/** Reads `align, gather`. A `*` or a backslash that was typed too does not matter. */
export function readEnvironments(list: string): Set<string> {
	return new Set(list.match(/[A-Za-z]+/g) ?? []);
}

/** Whether MathJax takes this as a length. */
export function isLength(text: string): boolean {
	return /^\s*[-+]?(?:\d+(?:[.,]\d*)?|[.,]\d+)\s*(?:em|ex|pt|pc|px|mu|mm|cm|in)\s*$/.test(text);
}
