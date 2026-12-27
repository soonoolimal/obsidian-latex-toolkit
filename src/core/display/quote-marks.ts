import { dropQuoteMarks, quoteDepth } from '../tex/lines';

/**
 * Takes the `> ` of a callout away from the lines of a formula.
 *
 * In Live Preview, Obsidian hands them to MathJax as part of the formula, which draws them as
 * "greater than". Reading view does not. Outside a callout a line may start with `>` too, but not
 * the one with the closing `$$`.
 */
export function removeQuoteMarks(tex: string): string {
	const lines = tex.split('\n').slice(1);
	// In a callout every line has the marks. More of them on a single line belong to the formula.
	return lines.length === 0 ? tex : dropQuoteMarks(tex, Math.min(...lines.map(quoteDepth)));
}

/** Whether a note may have a block formula in a callout. */
export function mayQuoteFormula(note: string): boolean {
	return />.*\$\$/.test(note);
}
