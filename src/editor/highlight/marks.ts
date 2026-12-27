/** Marks parts of the formulas that are on the screen. */
import { syntaxTree } from '@codemirror/language';
import { type EditorState, type Extension, Prec, type Range } from '@codemirror/state';
import { Decoration, type DecorationSet, type EditorView, ViewPlugin, type ViewUpdate } from '@codemirror/view';
import { type Formula, formulasIn } from '../context';

export type FindMarks = (state: EditorState, formula: Formula) => Range<Decoration>[];

export function markFormulas(finders: FindMarks[]): Extension {
	const markVisible = ({ state, visibleRanges }: EditorView): DecorationSet => {
		const formulas = visibleRanges.flatMap(({ from, to }) => formulasIn(state, from, to));
		// Two visible ranges may show parts of the same formula.
		const distinct = formulas.filter(({ from }, index) => from !== formulas[index - 1]?.from);
		const marks = distinct.flatMap((formula) => finders.flatMap((find) => find(state, formula)));
		return Decoration.set(marks, true);
	};
	const plugin = ViewPlugin.define(
		(view) => ({
			marks: markVisible(view),
			update({ docChanged, viewportChanged, selectionSet, startState, state, view }: ViewUpdate) {
				const isParsed = syntaxTree(startState) !== syntaxTree(state);
				if (docChanged || viewportChanged || selectionSet || isParsed) this.marks = markVisible(view);
			},
		}),
		{ decorations: ({ marks }) => marks },
	);
	// Inside the marks of Obsidian, so that these colours win.
	return Prec.highest(plugin);
}
