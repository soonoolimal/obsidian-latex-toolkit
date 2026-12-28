import { EditorSelection, EditorState } from '@codemirror/state';
import { describe, expect, it } from 'vitest';
import { formulasAtCursor } from '../../src/editor/inline-result';
import { fakeMarkdown } from './fake-markdown';

/** The formulas that are drawn for the cursor at `‸`. */
function drawn(note: string): string[] {
	const state = EditorState.create({
		doc: note.replace('‸', ''),
		selection: { anchor: note.indexOf('‸') },
		extensions: fakeMarkdown,
	});
	return formulasAtCursor(state).map(({ from, to }) => state.sliceDoc(from, to));
}

describe('formulasAtCursor', () => {
	it('finds the inline formula right before and right behind the cursor', () => {
		expect(drawn('a $x$‸ b')).toEqual(['x']);
		expect(drawn('a ‸$x$ b')).toEqual(['x']);
		expect(drawn('$x$‸')).toEqual(['x']);
		expect(drawn('‸$x$')).toEqual(['x']);
		expect(drawn('see $\\ref{eq:1.2}$‸.')).toEqual(['\\ref{eq:1.2}']);
	});

	it('finds both of two formulas that meet at the cursor', () => {
		expect(drawn('$x$‸$y$')).toEqual(['x', 'y']);
	});

	it('leaves the formula that holds the cursor as source', () => {
		for (const note of ['a $‸x$ b', 'a $x‸$ b', 'a $x‸y$ b']) expect(drawn(note)).toEqual([]);
	});

	it('leaves formulas alone that the cursor does not touch', () => {
		for (const note of ['a $x$ ‸b', 'a‸ $x$ b', '$x$ and $y$ ‸', '$x$\n‸']) expect(drawn(note)).toEqual([]);
	});

	it('leaves block formulas, empty and open formulas alone', () => {
		const notes = ['$$\nx\n$$‸', '‸$$\nx\n$$', '$$x$$‸', 'a $ $‸ b', 'a $x‸'];
		for (const note of notes) expect(drawn(note)).toEqual([]);
	});

	it('needs a lone cursor without a selection', () => {
		const state = (selection: EditorSelection): EditorState =>
			EditorState.create({
				doc: 'a $x$ b $y$',
				selection,
				extensions: [fakeMarkdown, EditorState.allowMultipleSelections.of(true)],
			});
		expect(formulasAtCursor(state(EditorSelection.single(2, 5)))).toEqual([]);
		expect(formulasAtCursor(state(EditorSelection.single(5, 6)))).toEqual([]);
		const two = EditorSelection.create([EditorSelection.cursor(5), EditorSelection.cursor(11)]);
		expect(formulasAtCursor(state(two))).toEqual([]);
		expect(formulasAtCursor(state(EditorSelection.single(5))).length).toBe(1);
	});
});
