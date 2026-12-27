/**
 * Finds the one symbol that a subscript, an accent or a font belongs to
 * (docs/editing-rules.md 2.4).
 */
import { isLetter, isOrdinary, operatorClass, takesScripts } from '../tex/classes';
import { isGap, takesBracket, tokenize } from '../tex/tokens';

export type ScriptMark = '_' | '^';

/** A subscript or superscript. Positions are those in the source. */
export interface Script {
	start: number;
	end: number;
	/** What stands in its braces, or the single symbol that has none. */
	content: { from: number; to: number };
	hasBraces: boolean;
}

export interface Scripted {
	/** Whether a digit after it is a subscript: true for `x`, `\alpha` and `\hat{x}`, not for `)` or `\log`. */
	isLetter: boolean;
	scripts: Partial<Record<ScriptMark, Script>>;
	/** Where its scripts and primes begin. */
	end: number;
	/** Where the last `'` ends, or -1. */
	primeEnd: number;
}

/** Commands that change the look of a symbol, which stays a symbol. */
export const DRESSES: ReadonlySet<string> = new Set(
	[
		'mathbf mathrm mathcal mathbb mathfrak mathscr mathsf mathit mathtt boldsymbol bm pmb',
		'hat bar tilde vec dot ddot check breve acute grave mathring widehat widetilde overline underline',
	].flatMap((names) => names.split(' ').map((name) => `\\${name}`)),
);

/** Commands with an argument that are not part of the formula. */
const NOT_FORMULA = /^\\(?:begin|tag|label|hspace|vspace|xrightarrow|xleftarrow|middle)$/;

interface Token {
	text: string;
	from: number;
	to: number;
}

/** The symbol at the end of the source with its scripts, or `null`, as after `=` or `(`. */
export function symbolBefore(source: string): Scripted | null {
	const tokens = locate(source);
	const scripts: Scripted['scripts'] = {};
	let end = source.length;
	let primeEnd = -1;
	let index = tokens.length - 1;
	for (; index >= 0; index--) {
		const token = tokens[index];
		if (!token || token.text === '{') return null;
		if (token.text === "'") {
			primeEnd = Math.max(primeEnd, token.to);
			end = token.from;
			continue;
		}
		const start = groupStart(tokens, index);
		const mark = tokens[start - 1];
		if (mark?.text !== '_' && mark?.text !== '^') break;
		const hasBraces = token.text === '}';
		scripts[mark.text] ??= {
			start: mark.from,
			end: token.to,
			content: hasBraces
				? { from: tokens[start]?.to ?? 0, to: token.from }
				: { from: tokens[start]?.from ?? 0, to: token.to },
			hasBraces,
		};
		end = mark.from;
		index = start - 1;
	}
	const kind = classify(tokens, index);
	return kind === null ? null : { isLetter: kind === 'letter', scripts, end, primeEnd };
}

/** Whether the source ends right inside a new script, as in `x_{`. */
export function opensScript(source: string): boolean {
	return /[_^]\{$/.test(source) && !/\\[_^]\{$/.test(source);
}

/** Length of the symbol that the source begins with, or 0, as for `\log` or `+`. */
export function firstSymbolLength(source: string): number {
	const [first, second] = locate(source);
	if (!first) return 0;
	if (isOrdinary(first.text)) return first.to;
	if (!DRESSES.has(first.text) || second?.text !== '{') return 0;
	let depth = 0;
	for (const token of locate(source)) {
		if (token.text === '{') depth++;
		if (token.text === '}' && --depth === 0) return token.to;
	}
	return 0;
}

/** What the last token before the scripts is. */
function classify(tokens: Token[], index: number): 'letter' | 'other' | null {
	const text = tokens[index]?.text;
	const previous = tokens[index - 1]?.text ?? '';
	if (text === undefined) return null;
	if (isLetter(text)) return 'letter';
	if (/^[0-9)\]!]$/.test(text) || text === '\\}') return 'other';
	if (text === '|' || text === '.') return /^\\(?:right|[bB]igg?r)$/.test(previous) ? 'other' : null;
	if (text !== '}') return takesScripts(text) && !isGap(text) && !takesBracket(text) ? 'other' : null;

	// Go back over the arguments of a command, such as `\frac{a}{b}` or `\sqrt[3]{x}`.
	let start = groupStart(tokens, index);
	while (tokens[start - 1]?.text === '}') start = groupStart(tokens, start - 1);
	if (tokens[start - 1]?.text === ']') start = groupStart(tokens, start - 1);
	const command = tokens[start - 1]?.text ?? '';
	if (NOT_FORMULA.test(command)) return null;
	if (/^\\(?:overset|underset|stackrel)$/.test(command)) {
		const base = tokens[index - 1]?.text ?? '';
		return operatorClass(base) === null ? 'other' : null;
	}
	return DRESSES.has(command) ? 'letter' : 'other';
}

/** Index of the bracket that opens the group ending at `end`. A single token is its own group. */
function groupStart(tokens: Token[], end: number): number {
	const closing = tokens[end]?.text;
	const opening = closing === '}' ? '{' : closing === ']' ? '[' : null;
	if (!opening) return end;
	let depth = 0;
	for (let index = end; index >= 0; index--) {
		if (tokens[index]?.text === closing) depth++;
		if (tokens[index]?.text === opening && --depth === 0) return index;
	}
	return -1;
}

function locate(source: string): Token[] {
	let to = 0;
	return tokenize(source).map((text) => ({ text, from: to, to: (to += text.length) }));
}
