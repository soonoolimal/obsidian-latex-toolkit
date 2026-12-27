/**
 * Finds the formula around a position in Obsidian's editor.
 *
 * This is the only file that depends on the node names of Obsidian's syntax tree. They are not
 * documented: a formula starts with a node whose name contains `math-begin` and ends with one
 * that contains `math-end`, both holding the dollar signs.
 */
import { syntaxTree } from '@codemirror/language';
import type { EditorState } from '@codemirror/state';
import { quoteDepth, scanTex, type TexContext } from '../core/tex/scan';

export interface Formula {
	kind: 'inline' | 'block';
	/** The source between the dollar signs. */
	from: number;
	to: number;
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

/** Gives up on the way back to the start of a formula, to stay fast in long notes. */
const MAX_STEPS = 20_000;

export function getCursorContext(state: EditorState, pos = state.selection.main.head): CursorContext {
	const formula = findFormula(state, pos);
	if (!formula) return { formula: null, tex: null };
	const source = state.sliceDoc(formula.from, pos);
	return { formula, tex: scanTex(source, source.length) };
}

export function findFormula(state: EditorState, pos: number): Formula | null {
	const top = syntaxTree(state).topNode;

	let begin = top.childBefore(pos);
	for (let step = 0; begin; begin = begin.prevSibling, step++) {
		if (begin.name.includes(END) || step > MAX_STEPS) return null;
		if (begin.name.includes(BEGIN)) break;
	}
	if (!begin) return null;

	const depth = quoteDepth(state.doc.lineAt(begin.from).text);
	if (pos < begin.to) {
		// Between the two dollars of `$$`: an empty inline formula, read as the start of a block.
		return { kind: 'inline', from: pos, to: pos, quoteDepth: depth };
	}

	let end = begin.nextSibling;
	while (end && !end.name.includes(END)) end = end.nextSibling;
	return {
		kind: state.sliceDoc(begin.from, begin.to).endsWith('$$') ? 'block' : 'inline',
		from: begin.to,
		to: end ? end.from : state.doc.length,
		quoteDepth: depth,
	};
}

/** Names of the syntax nodes around a position, for bug reports. */
export function describeNodes(state: EditorState, pos: number, count = 6): string[] {
	const top = syntaxTree(state).topNode;
	const describe = (node: { name: string; from: number; to: number }): string =>
		`${node.from - pos}..${node.to - pos} ${node.name}`;
	const nodes: string[] = [];
	for (let node = top.childBefore(pos), left = count; node && left > 0; node = node.prevSibling, left--) {
		nodes.unshift(describe(node));
	}
	for (let node = top.childAfter(pos), left = count; node && left > 0; node = node.nextSibling, left--) {
		const text = describe(node);
		if (!nodes.includes(text)) nodes.push(text);
	}
	return nodes;
}
