/** What Markdown puts at the start of a line. It is not part of the formula. */

/**
 * Length of the `> ` marks at the start of a line of a callout or quote.
 * They belong to Markdown, not to the formula. `depth` is the number of marks that the line
 * of the opening `$$` has, so that a `>` of the formula itself is not taken for a mark.
 */
export function quotePrefixLength(line: string, depth: number): number {
	let length = 0;
	for (let count = 0; count < depth; count++) {
		const mark = /^\s*> ?/.exec(line.slice(length));
		if (!mark) break;
		length += mark[0].length;
	}
	return length;
}

/** Takes the marks away from every line but the first, which may start in the middle of a line. */
export function dropQuoteMarks(text: string, depth: number): string {
	const [first = '', ...rest] = text.split('\n');
	return [first, ...rest.map((line) => line.slice(quotePrefixLength(line, depth)))].join('\n');
}

/** Number of `>` marks at the start of a line. */
export function quoteDepth(line: string): number {
	return /^(?:\s*>)*/.exec(line)?.[0].match(/>/g)?.length ?? 0;
}

/** Whether a line starts a callout, as in `> [!note] Title`. */
export function isCalloutTitle(line: string): boolean {
	return /^\s*(?:>\s*)+\[!/.test(line);
}

/** The marks of callouts, quotes and list items that a line starts with, and the spaces around them. */
export function lineMarks(line: string): string {
	return /^(?:\s*(?:>|(?:[-*+]|\d+[.)])(?=\s)))*\s*/.exec(line)?.[0] ?? '';
}

/** What the next line starts with, to stay in the callout and the list item of this one. */
export function nextLineStart(line: string): string {
	return lineMarks(line).replace(/[^\s>]/g, ' ');
}
