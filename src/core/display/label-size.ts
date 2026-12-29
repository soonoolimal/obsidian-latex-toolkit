/** Sets the size of the labels of braces and long arrows (docs/features.md 8.2). */
import { isLongArrow, tokenize } from '../tex/tokens';

/** The LaTeX commands for sizes, from small to large. */
export const SIZES = [
	'tiny',
	'scriptsize',
	'footnotesize',
	'small',
	'normalsize',
	'large',
	'Large',
	'LARGE',
	'huge',
	'Huge',
] as const;

export type Size = (typeof SIZES)[number];

/** Which size the labels of a command get. The names have no backslash. */
export type LabelSizes = ReadonlyMap<string, Size>;

/** The label of a brace is a script behind it. The labels of an arrow are its arguments. */
const BRACE = /^\\(?:under|over)brace$/;

/** With one of these, a label has a size already. */
const HAS_SIZE = new RegExp(`^\\\\(?:${SIZES.join('|')}|Tiny|(?:display|text|script|scriptscript)style)$`);

interface Token {
	text: string;
	from: number;
	to: number;
}

/** Positions of tokens: the first one, and the one behind the last. */
interface Label {
	start: number;
	end: number;
}

/** @param name Of a command, without the backslash. */
export function hasLabel(name: string): boolean {
	return BRACE.test(`\\${name}`) || isLongArrow(`\\${name}`);
}

export function resizeLabels(tex: string, sizes: LabelSizes): string {
	const tokens = readTokens(tex);
	const inserts: { pos: number; text: string }[] = [];
	for (const [index, { text }] of tokens.entries()) {
		const size = text.startsWith('\\') ? sizes.get(text.slice(1)) : undefined;
		if (!size) continue;
		const labels = BRACE.test(text) ? scriptsAfter(tokens, index + 1) : isLongArrow(text) ? argumentsAt(tokens, index + 1) : [];
		for (const { start, end } of labels) {
			const inside = tokens.slice(start, end);
			const [first] = inside;
			if (!first || inside.length === 2 || inside.some((token) => HAS_SIZE.test(token.text))) continue;
			if (inside.length > 1) inserts.push({ pos: first.to, text: `\\${size} ` });
			else inserts.push({ pos: first.from, text: `{\\${size} ` }, { pos: first.to, text: '}' });
		}
	}
	return insertAll(tex, inserts);
}

/** `_{...}` and `^{...}` behind the body of a brace. */
function scriptsAfter(tokens: Token[], body: number): Label[] {
	const labels: Label[] = [];
	let index = endOfBody(tokens, body);
	while (index > body) {
		while (/^\\(?:no)?limits$/.test(tokens[index]?.text ?? '')) index++;
		if (!/^[_^]$/.test(tokens[index]?.text ?? '')) break;
		const end = endOfLabel(tokens, index + 1, '{');
		if (end === index + 1) break;
		labels.push({ start: index + 1, end });
		index = end;
	}
	return labels;
}

/** `[...]` and `{...}` of an arrow. */
function argumentsAt(tokens: Token[], start: number): Label[] {
	const middle = tokens[start]?.text === '[' ? endOfLabel(tokens, start, '[') : start;
	const end = endOfLabel(tokens, middle, '{');
	return [
		{ start, end: middle },
		{ start: middle, end },
	].filter((label) => label.end > label.start);
}

/**
 * Where a label ends: one in brackets, or a single letter or digit. A label that starts with a
 * command and has no braces is left as it is, because only MathJax knows where that command ends.
 *
 * @returns `start` where there is no such label.
 */
function endOfLabel(tokens: Token[], start: number, opening: '{' | '['): number {
	const text = tokens[start]?.text ?? '';
	if (text === opening) return endOfGroup(tokens, start, opening === '{' ? '}' : ']');
	return opening === '{' && /^[\p{L}\p{N}]$/u.test(text) ? start + 1 : start;
}

/** What a brace stands on. Without braces it is one token, as in `\underbrace x`. */
function endOfBody(tokens: Token[], start: number): number {
	const text = tokens[start]?.text;
	if (text === '{') return endOfGroup(tokens, start, '}');
	return text === undefined || text === '}' ? start : start + 1;
}

/** Without its closing bracket, a group is none. MathJax ends `[...]` at the first `]` outside braces. */
function endOfGroup(tokens: Token[], start: number, closing: string): number {
	let depth = 0;
	for (let index = start + 1; index < tokens.length; index++) {
		const text = tokens[index]?.text;
		if (depth === 0 && text === closing) return index + 1;
		if (text === '{') depth++;
		else if (text === '}' && depth-- === 0) break;
	}
	return start;
}

/** Without spaces, and so without comments. */
function readTokens(tex: string): Token[] {
	const tokens: Token[] = [];
	let pos = 0;
	for (const text of tokenize(tex)) {
		if (text.trim() !== '') tokens.push({ text, from: pos, to: pos + text.length });
		pos += text.length;
	}
	return tokens;
}

function insertAll(tex: string, inserts: { pos: number; text: string }[]): string {
	let result = '';
	let done = 0;
	for (const { pos, text } of inserts.sort((a, b) => a.pos - b.pos)) {
		result += tex.slice(done, pos) + text;
		done = pos;
	}
	return result + tex.slice(done);
}
