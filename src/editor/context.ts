/**
 * Finds the formula around a position in Obsidian's editor.
 *
 * This is the only file that depends on the node names of Obsidian's syntax tree. They are not
 * documented. Seen in Obsidian 1.16.2: a formula starts with a node whose name contains
 * `math-begin` and ends with one that contains `math-end`, both holding the dollar signs.
 * In inline formulas these nodes are at the top of the tree. In block formulas every line is a
 * `HyperMD-math` node, and they are inside it.
 * Code is made of `inline-code` nodes, or of lines whose name contains `HyperMD-codeblock`.
 */
import { syntaxTree } from '@codemirror/language';
import type { EditorState } from '@codemirror/state';
import type { SyntaxNode } from '@lezer/common';
import type { Range } from '../core/tex/pairs';
import { scanTex, type TexContext } from '../core/tex/scan';
import { nextLineStart, quoteDepth, quotePrefixLength } from '../core/text/lines';

export interface Formula {
	kind: 'inline' | 'block';
	/** The source between the dollar signs. */
	from: number;
	to: number;
	/** The dollar signs. `close` is `null` when the formula does not end. */
	open: Range;
	close: Range | null;
	/** Number of `>` marks on the line where the formula starts. */
	quoteDepth: number;
}

export interface CursorContext {
	/** `null` in text. */
	formula: Formula | null;
	/** Positions are relative to `formula.from`. */
	tex: TexContext | null;
}

const BEGIN = 'math-begin';
const END = 'math-end';
const CODE_BLOCK = 'HyperMD-codeblock';
const INLINE_CODE = 'inline-code';
const MARKUP = 'formatting';

/** How far to look for the start of a formula, to stay fast in long notes. */
const MAX_DISTANCE = 50_000;

export function getCursorContext(state: EditorState, pos = state.selection.main.head): CursorContext {
	const formula = findFormula(state, pos);
	if (!formula) return { formula: null, tex: null };
	const source = state.sliceDoc(formula.from, pos);
	return { formula, tex: scanTex(source, source.length) };
}

export function findFormula(state: EditorState, pos: number): Formula | null {
	const mark = lastMarkBefore(state, pos);
	if (!mark) return null;
	if (pos < mark.to) {
		// Between the two dollars of `$$`: an empty inline formula, which the editor reads as the
		// start of a block, or as the end of one that an empty formula further up has started.
		const [open, close] = [{ from: mark.from, to: pos }, { from: pos, to: mark.to }];
		const quotes = quoteDepth(state.doc.lineAt(mark.from).text);
		return { kind: 'inline', from: pos, to: pos, open, close, quoteDepth: quotes };
	}
	return mark.name.includes(BEGIN) ? formulaFrom(state, mark) : null;
}

/** The formulas that reach into a part of the note. */
export function formulasIn(state: EditorState, from: number, to: number): Formula[] {
	const first = lastMarkBefore(state, from);
	const marks = first ? [first] : [];
	syntaxTree(state).iterate({
		from,
		to,
		enter: (node) => {
			if (node.from >= from && isMark(node.name)) marks.push({ name: node.name, from: node.from, to: node.to });
		},
	});
	return marks.flatMap((mark, index) =>
		mark.name.includes(BEGIN) ? [formulaFrom(state, mark, marks[index + 1])] : [],
	);
}

function formulaFrom(state: EditorState, begin: Mark, next?: Mark): Formula {
	const close = next?.name.includes(END) ? next : firstEndAfter(state, begin.to);
	return {
		kind: state.sliceDoc(begin.from, begin.to).endsWith('$$') ? 'block' : 'inline',
		from: begin.to,
		to: close?.from ?? state.doc.length,
		open: { from: begin.from, to: begin.to },
		close: close && { from: close.from, to: close.to },
		quoteDepth: quoteDepth(state.doc.lineAt(begin.from).text),
	};
}

/** What a new line in a formula starts with, to stay in the callout or the list item. */
export function startOfNextLine(state: EditorState, pos: number, formula: Formula): string {
	const { from } = state.doc.lineAt(pos);
	const text = state.sliceDoc(from, pos);
	// Where the formula starts, its line may start with the mark of a list item. Elsewhere `-` is a minus.
	if (from < formula.from) return nextLineStart(text.slice(0, formula.from - from));
	const marks = quotePrefixLength(text, formula.quoteDepth);
	return text.slice(0, marks) + (/^\s*/.exec(text.slice(marks))?.[0] ?? '');
}

/** Whether the text around a position is code, where names stay as typed. */
export function isInCode(state: EditorState, pos: number): boolean {
	const before = nodeNames(state, pos, -1);
	if (before.some((name) => name.includes(CODE_BLOCK))) return true;
	const inline = before.find((name) => name.includes(INLINE_CODE));
	if (inline === undefined) return false;
	// Right after the last backtick, the code is over.
	return !inline.includes(MARKUP) || nodeNames(state, pos, 1).some((name) => name.includes(INLINE_CODE));
}

/** Names of the nodes that hold the character before (`-1`) or after (`1`) a position. */
function nodeNames(state: EditorState, pos: number, side: -1 | 1): string[] {
	const names: string[] = [];
	let node: SyntaxNode | null = syntaxTree(state).resolveInner(pos, side);
	for (; node; node = node.parent) names.push(node.name);
	return names;
}

interface Mark {
	name: string;
	from: number;
	to: number;
}

/** The last start or end of a formula that begins before `pos`. */
function lastMarkBefore(state: EditorState, pos: number): Mark | null {
	const limit = Math.max(0, pos - MAX_DISTANCE);
	let mark: Mark | null = null;
	// Look at the near text first. Most formulas are short.
	for (let size = 500, to = pos; !mark && to > limit; size *= 4) {
		const from = Math.max(limit, to - size);
		syntaxTree(state).iterate({
			from,
			to,
			enter: (node) => {
				if (node.from < pos && isMark(node.name)) mark = { name: node.name, from: node.from, to: node.to };
			},
		});
		to = from;
	}
	return mark;
}

function firstEndAfter(state: EditorState, pos: number): Mark | null {
	const limit = Math.min(state.doc.length, pos + MAX_DISTANCE);
	let mark: Mark | null = null;
	for (let size = 500, from = pos; !mark && from < limit; size *= 4) {
		const to = Math.min(limit, from + size);
		syntaxTree(state).iterate({
			from,
			to,
			enter: (node) => {
				if (mark) return false;
				if (node.from >= pos && node.name.includes(END)) mark = { name: node.name, from: node.from, to: node.to };
				return undefined;
			},
		});
		from = to;
	}
	return mark;
}

function isMark(name: string): boolean {
	return name.includes(BEGIN) || name.includes(END);
}

/** Names of the syntax nodes around a position, for bug reports. Indented by depth. */
export function describeNodes(state: EditorState, pos: number, distance = 60): string[] {
	const nodes: string[] = [];
	let depth = -1;
	syntaxTree(state).iterate({
		from: Math.max(0, pos - distance),
		to: Math.min(state.doc.length, pos + distance),
		enter: (node) => {
			if (depth >= 0) nodes.push(`${'  '.repeat(depth)}${node.from - pos}..${node.to - pos} ${node.name}`);
			depth++;
		},
		leave: () => {
			depth--;
		},
	});
	return nodes;
}
