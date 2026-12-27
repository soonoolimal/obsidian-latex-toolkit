/** Chooses the size of brackets: `\left...\right`, or `\big` and the like around a brace (docs/features.md 3). */
import { type Bar, type BracketPair, bracketPairs, type Range } from '../tex/pairs';
import { scanTex } from '../tex/scan';
import { tokenize } from '../tex/tokens';

/** The commands of LaTeX for a fixed size, from small to large. `''` is a bracket without a command. */
export const FIXED_SIZES = ['', '\\big', '\\Big', '\\bigg', '\\Bigg'] as const;
export type FixedSize = (typeof FIXED_SIZES)[number];

/**
 * The fixed size that is closest to what `\left` picks for the content.
 * `null` when MathJax cannot tell.
 * @param formula A single pair of `\left...\right`.
 */
export type Measure = (formula: string) => FixedSize | null;

export interface Replacement extends Range {
	insert: string;
}

/** Commands that make a bracket grow, such as `\sum`, `\iint` and `\dfrac`. */
const TALL = /^\\[A-Za-z]*(?:sum|int|frac|prod|bigcup|bigcap)$/;
const BRACE = /^\\(?:under|over)brace$/;

/**
 * Makes the brackets around tall content grow with it.
 * @param touched What is being typed. Other brackets stay as they are.
 */
export function enlargeBrackets(source: string, touched: Range[]): Replacement[] {
	const isTyped = (range: Range): boolean => touched.some(({ from, to }) => from <= range.from && range.to <= to);
	const tall = commands(source, TALL);
	if (tall.length === 0) return [];
	const isMath = (pos: number): boolean => scanTex(source, pos).mode === 'math';

	const replacements: Replacement[] = [];
	for (const pair of bracketPairs(source)) {
		const content = { from: pair.open.to, to: pair.close.from };
		const inside = tall.filter((command) => content.from <= command.from && command.to <= content.to);
		if (inside.length === 0 || pair.size === 'fixed' || pair.isSplit) continue;
		const isGrowing = inside.some(isTyped);
		// `\left...\right` has its size already. A `\mid` typed in it still has to follow.
		if (!isGrowing && !(pair.size === 'left' && pair.bars.some(isTyped))) continue;
		if (isMath(pair.open.from)) replacements.push(...resize(source, pair, 'left'));
	}
	return replacements.filter(({ from, to, insert }) => source.slice(from, to) !== insert);
}

/**
 * Gives every `\left...\right` around a new brace a fixed size, because `\left` would also cover
 * the brace and its label.
 * @param at Where the brace goes. It is not in `source` yet.
 */
export function fixBrackets(source: string, at: Range, measure: Measure): Replacement[] {
	const replacements: Replacement[] = [];
	for (const pair of bracketPairs(source)) {
		if (pair.size !== 'left' || pair.open.to > at.from || at.to > pair.close.from) continue;
		const size = measure(withoutBraces(source.slice(pair.open.from, pair.close.to)));
		if (size !== null) replacements.push(...resize(source, pair, size));
	}
	return replacements;
}

function resize(source: string, { open, close, bars }: BracketPair, size: FixedSize | 'left'): Replacement[] {
	const replacements = [
		{ ...open, insert: resizeBracket(source, open, size === 'left' ? '\\left' : size) },
		...bars.flatMap((bar) => resizeBar(source, bar, size) ?? []),
		{ ...close, insert: resizeBracket(source, close, size === 'left' ? '\\right' : size) },
	];
	return replacements.map(({ from, to, insert }) => {
		// A command must not run into the letters behind it.
		const isCommand = /\\[A-Za-z]+$/.test(source.slice(0, from) + insert);
		return { from, to, insert: isCommand && /^[A-Za-z]/.test(source.slice(to)) ? `${insert} ` : insert };
	});
}

function resizeBracket(source: string, { from, to }: Range, command: string): string {
	const bracket = source.slice(from, to).replace(/^\\(?:left|right)(?![A-Za-z])/, '');
	if (command !== '') return command + bracket;
	// These mean a bracket only behind `\left` and `\right`.
	return { '.': '', '<': '\\langle', '>': '\\rangle' }[bracket] ?? bracket;
}

/** `\middle|` has no gaps of its own, unlike `\mid` and `\biggm|`. */
function resizeBar(source: string, { from, to, sign }: Bar, size: FixedSize | 'left'): Replacement | null {
	if (size === 'left') {
		if (sign !== null) return null;
		// The space behind `\mid` was only there to end the command.
		const end = /^ [A-Za-z]/.test(source.slice(to)) ? to + 1 : to;
		return { from, to: end, insert: '\\;\\middle|\\;' };
	}
	if (size !== '') return { from, to, insert: `${size}m${sign ?? '|'}` };
	return { from, to, insert: sign === null || sign === '|' ? '\\mid' : `\\;${sign}\\;` };
}

/** Where the commands of a kind stand. */
function commands(source: string, kind: RegExp): Range[] {
	const found: Range[] = [];
	let from = 0;
	for (const token of tokenize(source)) {
		if (kind.test(token)) found.push({ from, to: from + token.length });
		from += token.length;
	}
	return found;
}

/** Takes the braces and their labels away: `\underbrace{x}_{1}` becomes `{x}`. */
function withoutBraces(source: string): string {
	const tokens = tokenize(source);
	const read = (start: number): { text: string; end: number } => {
		let text = '';
		let index = start;
		while (index < tokens.length && tokens[index] !== '}') {
			const token = tokens[index++] ?? '';
			if (token === '{') {
				const group = read(index);
				text += `{${group.text}}`;
				index = group.end + 1;
			} else if (BRACE.test(token)) {
				const [content, end] = argument(index);
				text += `{${content}}`;
				index = end;
				while (/^[_^]$/.test(tokens[index] ?? '')) index = argument(index + 1)[1];
			} else {
				text += token;
			}
		}
		return { text, end: index };
	};
	const argument = (start: number): [string, number] => {
		if (tokens[start] !== '{') return [tokens[start] ?? '', start + 1];
		const group = read(start + 1);
		return [group.text, group.end + 1];
	};
	return read(0).text;
}
