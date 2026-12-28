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

/**
 * The environments to choose from: those with rows where MathJax takes a gap. `dcases` and the ones
 * after it belong to the package mathtools, which not every MathJax loads.
 */
export const ENVIRONMENTS = [
	...['align', 'gather', 'cases', 'aligned', 'gathered', 'split', 'multline', 'alignat', 'alignedat', 'flalign', 'eqnarray'],
	...['matrix', 'pmatrix', 'bmatrix', 'Bmatrix', 'vmatrix', 'Vmatrix', 'smallmatrix', 'array'],
	...['dcases', 'rcases', 'drcases', 'multlined'],
];

const HAS_STAR = /^(?:align|gather|multline|alignat|flalign|eqnarray)$/;

/** An environment and the one with `*`, which the gap goes to as well. */
export function environmentLabel(name: string): string {
	return HAS_STAR.test(name) ? `${name}, ${name}*` : name;
}

/** A formula to find out whether MathJax knows an environment. With `*` it does not count as numbered. */
export function environmentSample(name: string): string {
	const full = HAS_STAR.test(name) ? `${name}*` : name;
	const argument = name === 'array' ? '{c}' : /^align(?:at|edat)$/.test(name) ? '{1}' : '';
	return `\\begin{${full}}${argument} a \\\\ b \\end{${full}}`;
}

/** Whether MathJax takes this as a length. */
export function isLength(text: string): boolean {
	return /^\s*[-+]?(?:\d+(?:[.,]\d*)?|[.,]\d+)\s*(?:em|ex|pt|pc|px|mu|mm|cm|in)\s*$/.test(text);
}
