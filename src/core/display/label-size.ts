/** Sets the size of the labels of braces and long arrows (docs/features.md 8.2). */
import { DRESSES } from '../engine/symbol';
import { holdsWords } from '../tex/scan';
import { tokenize } from '../tex/tokens';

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
const BRACE = /^(?:under|over)brace$/;
const ARROW = /^x(?:[A-Za-z]*(?:arrow|harpoon(?:up|down|s))|mapsto|longequal|tofrom)$/;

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

export function hasLabel(command: string): boolean {
	return BRACE.test(command) || ARROW.test(command);
}

export function resizeLabels(tex: string, sizes: LabelSizes): string {
	const tokens = readTokens(tex);
	const inserts: { pos: number; text: string }[] = [];
	for (const [index, { text }] of tokens.entries()) {
		const name = text.slice(1);
		const size = text.startsWith('\\') ? sizes.get(name) : undefined;
		if (!size) continue;
		const labels = BRACE.test(name) ? scriptsAfter(tokens, index + 1) : ARROW.test(name) ? argumentsAt(tokens, index + 1) : [];
		for (const { start, end } of labels) {
			const inside = tokens.slice(start, end);
			const [first] = inside;
			const last = inside[inside.length - 1];
			if (!first || !last || inside.some((token) => HAS_SIZE.test(token.text))) continue;
			const isGroup = /^[{[]$/.test(first.text) && /^[}\]]$/.test(last.text);
			if (isGroup && inside.length === 2) continue;
			if (isGroup) inserts.push({ pos: first.to, text: `\\${size} ` });
			else inserts.push({ pos: first.from, text: `{\\${size} ` }, { pos: last.to, text: '}' });
		}
	}
	return insertAll(tex, inserts);
}

/** `_{...}` and `^{...}` behind the body of a brace. */
function scriptsAfter(tokens: Token[], body: number): Label[] {
	const labels: Label[] = [];
	let index = endOfArgument(tokens, body);
	for (;;) {
		while (/^\\(?:no)?limits$/.test(tokens[index]?.text ?? '')) index++;
		if (!/^[_^]$/.test(tokens[index]?.text ?? '')) return labels;
		const end = endOfArgument(tokens, index + 1);
		labels.push({ start: index + 1, end });
		index = end;
	}
}

/** `[...]` and `{...}` of an arrow. */
function argumentsAt(tokens: Token[], start: number): Label[] {
	const hasOption = tokens[start]?.text === '[';
	const middle = hasOption ? endOfGroup(tokens, start, ']') : start;
	if (hasOption && middle === start) return [];
	const end = endOfArgument(tokens, middle);
	return [
		{ start, end: middle },
		{ start: middle, end },
	];
}

/** A group, a character, or a command with its arguments. */
function endOfArgument(tokens: Token[], start: number): number {
	const text = tokens[start]?.text;
	if (text === undefined || text === '}') return start;
	if (text === '{') return endOfGroup(tokens, start, '}');
	let end = start + 1;
	if (!/^\\[A-Za-z]/.test(text)) return end;
	if (text === '\\sqrt' && tokens[end]?.text === '[') end = endOfGroup(tokens, end, ']');
	for (let count = argumentCount(text); count > 0; count--) end = endOfArgument(tokens, end);
	while (tokens[end]?.text === '{') {
		const next = endOfGroup(tokens, end, '}');
		if (next === end) break;
		end = next;
	}
	return end;
}

/** Arguments may stand without braces, as in `\frac12` and `\hat x`. */
function argumentCount(command: string): number {
	if (/^\\[cdt]?(?:frac|binom)$/.test(command)) return 2;
	return DRESSES.has(command) || command === '\\sqrt' || holdsWords(command) ? 1 : 0;
}

/** Without its closing bracket, a group counts as empty. */
function endOfGroup(tokens: Token[], start: number, closing: string): number {
	let depth = 0;
	for (let index = start + 1; index < tokens.length; index++) {
		const text = tokens[index]?.text;
		if (depth === 0 && text === closing) return index + 1;
		if (text === '{') depth++;
		else if (text === '}') depth--;
	}
	return start;
}

/** Without spaces and comments. */
function readTokens(tex: string): Token[] {
	const tokens: Token[] = [];
	let pos = 0;
	let isComment = false;
	for (const text of tokenize(tex)) {
		const from = pos;
		pos += text.length;
		if (text === '%') isComment = true;
		if (!isComment && text.trim() !== '') tokens.push({ text, from, to: pos });
		if (text.includes('\n')) isComment = false;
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
