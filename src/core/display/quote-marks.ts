import { quoteDepth, quotePrefixLength } from '../tex/scan';

/**
 * Takes the `> ` of a callout away from the lines of a formula.
 *
 * In Live Preview, Obsidian hands them to MathJax as part of the formula, which draws them as
 * "greater than". Reading view does not. Outside a callout a line may start with `>` too, but not
 * the one with the closing `$$`.
 */
export function removeQuoteMarks(tex: string): string {
	const [first = '', ...rest] = tex.split('\n');
	if (rest.length === 0) return tex;
	// In a callout every line has the marks. More of them on a single line belong to the formula.
	const depth = Math.min(...rest.map(quoteDepth));
	if (depth === 0) return tex;
	return [first, ...rest.map((line) => line.slice(quotePrefixLength(line, depth)))].join('\n');
}
