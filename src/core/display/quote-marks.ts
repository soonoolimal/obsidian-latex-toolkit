import { dropQuoteMarks, quoteDepth } from '../text/lines';

/**
 * Takes the `> ` of a callout away from the lines of a formula.
 *
 * In Live Preview, Obsidian hands them to MathJax as part of the formula, which draws them as
 * "greater than". Reading view does not.
 *
 * The formula does not say whether it stands in a callout. There every line after the first starts
 * with the marks. Elsewhere a line may start with `>` too, but not the last one where the closing
 * `$$` stands on a line of its own.
 */
export function removeQuoteMarks(tex: string): string {
	const lines = tex.split('\n').slice(1);
	// In a callout every line has the marks. More of them on a single line belong to the formula.
	return lines.length === 0 ? tex : dropQuoteMarks(tex, Math.min(...lines.map(quoteDepth)));
}
