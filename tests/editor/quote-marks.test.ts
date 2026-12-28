import { EditorState } from '@codemirror/state';
import { describe, expect, it } from 'vitest';
import { formulasIn } from '../../src/editor/context';
import { hideQuoteMarks, markLastLine } from '../../src/editor/highlight/quote-marks';
import { fakeMarkdown } from './fake-markdown';

/** The note with the hidden marks replaced by `_`. `‸` marks the cursor. */
function draw(note: string): string {
	const anchor = note.indexOf('‸');
	let doc = note.replace('‸', '');
	const state = EditorState.create({ doc, selection: { anchor }, extensions: fakeMarkdown });
	for (const { from, to } of formulasIn(state, 0, doc.length).flatMap((formula) => hideQuoteMarks(state, formula))) {
		doc = doc.slice(0, from) + '_'.repeat(to - from) + doc.slice(to);
	}
	return doc;
}

describe('hideQuoteMarks', () => {
	it('hides the marks from the second line on', () => {
		expect(draw('> a\n> $$\n> x > 0\n> $$\n> ‸')).toBe('> a\n> $$\n__x > 0\n__$$\n> ');
		expect(draw('> > $$\n> > x\n> > $$\n‸')).toBe('> > $$\n____x\n____$$\n');
	});

	it('shows them on the line with the cursor', () => {
		expect(draw('> $$\n> x‸\n> $$')).toBe('> $$\n> x\n__$$');
	});

	it('leaves callouts and other formulas alone', () => {
		for (const note of ['‸> [!note] a\n> $$\n> x\n> $$', '‸$$\n> x\n$$', '‸> $x$\n> y']) {
			expect(draw(note)).toBe(note.replace('‸', ''));
		}
	});

	it('stops where the quote ends', () => {
		expect(draw('> $$\n> x\n\n> y‸')).toBe('> $$\n__x\n\n> y');
	});
});

describe('markLastLine', () => {
	const linesOf = (doc: string): number[] => {
		const state = EditorState.create({ doc, extensions: fakeMarkdown });
		const marks = formulasIn(state, 0, doc.length).flatMap((formula) => markLastLine(state, formula));
		return marks.map(({ from }) => state.doc.lineAt(from).number);
	};

	it('finds the line where a block formula of a quote ends', () => {
		expect(linesOf('> $$\n> x\n> $$\n> $$y$$\n> $z$')).toEqual([3, 4]);
	});

	it('leaves other formulas alone', () => {
		expect(linesOf('$$\nx\n$$')).toEqual([]);
		expect(linesOf('> $$\n> x')).toEqual([]);
	});
});
