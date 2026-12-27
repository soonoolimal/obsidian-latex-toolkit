// Ported from artisticat1/obsidian-latex-suite@1.14.7 (src/features/tabout.ts), MIT, Copyright (c)
// 2022 artisticat1. Modified: works on tokens, and passes over the names in \begin{...} and \end{...}.
/** Finds the bracket that Tab and Shift+Tab go past. */
import { takesBracket, tokenize } from './tokens';

const CLOSING = new Set([
	...[')', ']', '}', '\\}', '\\rbrack', '\\rbrace', '\\rangle'],
	...['\\rvert', '\\rVert', '\\rfloor', '\\rceil', '\\urcorner'],
]);
const OPENING = new Set([
	...['(', '[', '{', '\\{', '\\lbrack', '\\lbrace', '\\langle'],
	...['\\lvert', '\\lVert', '\\lfloor', '\\lceil', '\\ulcorner'],
]);

/** The end of the next closing bracket, also if it was opened behind the position. */
export function behindNextClosing(source: string, pos: number): number | null {
	for (const { command, bracket, from, to } of units(source)) {
		// Going into `\begin{...}` or behind `\end{...}` is not what a bracket does.
		if (to > pos && !(from >= pos && isEdge(command)) && isBracket(command, bracket, '\\right', CLOSING)) return to;
	}
	return null;
}

/** The start of the last opening bracket before the position. */
export function beforeLastOpening(source: string, pos: number): number | null {
	let start: number | null = null;
	for (const { command, bracket, from, to } of units(source)) {
		if (to > pos) break;
		if (!isEdge(command) && isBracket(command, bracket, '\\left', OPENING)) start = from;
	}
	return start;
}

interface Unit {
	command: string | null;
	bracket: string;
	from: number;
	to: number;
}

/** A command with its bracket such as `\right)`, `\begin{...}` as a whole, or a single token. */
function units(source: string): Unit[] {
	const found: Unit[] = [];
	const tokens = tokenize(source);
	let from = 0;
	for (let index = 0; index < tokens.length; index++) {
		const token = tokens[index] ?? '';
		let to = from + token.length;
		let bracket = token;
		const hasCommand = takesBracket(token) || isEdge(token);
		if (takesBracket(token)) {
			bracket = tokens[index + 1] ?? '';
			// `\right` without its bracket ends there, so that the bracket can be typed.
			if (/^\s?$/.test(bracket)) bracket = '';
			else index++;
			to += bracket.length;
		} else if (isEdge(token)) {
			const name = /^\s*\{[^{}]*\}/.exec(source.slice(to))?.[0] ?? '';
			index += tokenize(name).length;
			to += name.length;
			bracket = name.slice(-1);
		}
		found.push({ command: hasCommand ? token : null, bracket, from, to });
		from = to;
	}
	return found;
}

function isEdge(command: string | null): boolean {
	return command === '\\begin' || command === '\\end';
}

/** @param any After this command, every sign is a bracket. */
function isBracket(command: string | null, bracket: string, any: string, brackets: Set<string>): boolean {
	if (command === any) return true;
	return command !== '\\left' && command !== '\\right' && command !== '\\middle' && brackets.has(bracket);
}
