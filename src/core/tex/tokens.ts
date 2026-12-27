/** Splits LaTeX source into commands (`\alpha`, `\\`, `\ `) and single characters. */
export function tokenize(source: string): string[] {
	return source.match(/\\(?:[A-Za-z]+|[^])|[^]/g) ?? [];
}

/** Commands that only make a gap, such as `\;`. */
export function isGap(token: string): boolean {
	return /^\\(?:[,:;!> ]|quad|qquad|enspace|thinspace|medspace|thickspace|negthinspace)$/.test(token);
}

/** Commands that take the next character as a bracket, such as `\left`. */
export function takesBracket(token: string): boolean {
	return /^\\(?:left|right|middle|[bB]igg?[lmr]?)$/.test(token);
}
