import { EditorState } from '@codemirror/state';
import { describe, expect, it } from 'vitest';
import { describeNodes, formulasIn, getCursorContext, isInCode, type CursorContext } from '../../src/editor/context';
import { fakeMarkdown } from './fake-markdown';

/** `‸` marks the cursor. */
function contextOf(text: string): CursorContext & { source: string | null } {
	const pos = text.indexOf('‸');
	const state = EditorState.create({
		doc: text.replace('‸', ''),
		selection: { anchor: pos },
		extensions: [fakeMarkdown],
	});
	const context = getCursorContext(state);
	const { formula } = context;
	return { ...context, source: formula && state.sliceDoc(formula.from, formula.to) };
}

describe('getCursorContext', () => {
	it.each([
		'‸',
		'te‸xt',
		'‸$x$',
		'$x$‸',
		'$x$ te‸xt $y$',
		'$$\nx\n$$‸',
		'$$\nx\n$$\n\n‸\n\n$$\ny\n$$',
		'costs 5$ te‸xt',
		'`$x‸$`',
	])('is in text: %j', (text) => {
		expect(contextOf(text)).toMatchObject({ formula: null, tex: null });
	});

	it.each([
		['a $‸x$ b', 'inline', 'x'],
		['a $x‸$ b', 'inline', 'x'],
		['a $x \\alpha‸ y$ b', 'inline', 'x \\alpha y'],
		['a $‸$ b', 'inline', ''],
		// The editor reads the first pair as the start of a block, and the second as its end.
		['a $$ b\n\nc $‸$ d', 'inline', ''],
		['$$‸$$', 'block', ''],
		['$$\n‸\n$$', 'block', '\n\n'],
		['$$\nx\n\n‸\n\ny\n$$', 'block', '\nx\n\n\n\ny\n'],
		['$$\nx‸', 'block', '\nx'],
		['> $$\n> x‸\n> $$', 'block', '\n> x\n> '],
	])('is in a formula: %j', (text, kind, source) => {
		const context = contextOf(text);
		expect(context.formula?.kind).toBe(kind);
		expect(context.source).toBe(source);
	});

	it('reads the inside of the formula and the quote marks', () => {
		const context = contextOf('> $$\n> \\begin{align*}\n> x &= \\text{a‸}\n> \\end{align*}\n> $$');
		expect(context.formula?.quoteDepth).toBe(1);
		expect(context.tex).toMatchObject({ environments: ['align*'], cellsBefore: 1, mode: 'text' });
	});

	it('finds the start of a long formula', () => {
		const lines = '\\alpha + \\beta \\\\\n'.repeat(500);
		expect(contextOf(`$x$\n\n$$\n${lines}‸${lines}$$`).formula?.kind).toBe('block');
	});
});

describe('formulasIn', () => {
	const sources = (text: string, from = 0, to = text.length): string[] => {
		const state = EditorState.create({ doc: text, extensions: [fakeMarkdown] });
		return formulasIn(state, from, to).map(({ open, close }) => text.slice(open.from, close?.to));
	};

	it('finds every formula', () => {
		expect(sources('a $x$ b\n\n$$\ny\n$$\n`$z$`')).toEqual(['$x$', '$$\ny\n$$']);
	});

	it('finds those that begin before or end behind the range', () => {
		const text = '$a$ $$\nlong\n$$ $b$ $c$';
		expect(sources(text, 7, 9)).toEqual(['$$\nlong\n$$']);
		expect(sources(text, 9, 17)).toEqual(['$$\nlong\n$$', '$b$']);
	});

	it('finds one that does not end', () => {
		expect(sources('$a$ $$\nb')).toEqual(['$a$', '$$\nb']);
	});
});

describe('isInCode', () => {
	const check = (text: string): boolean =>
		isInCode(EditorState.create({ doc: text.replace('‸', ''), extensions: [fakeMarkdown] }), text.indexOf('‸'));

	it.each(['`‸ab`', '`a‸b`', '`ab‸`', '```\na‸b\n```', '```j‸s\nab\n```', '```\nab\n``‸`'])('is in code: %j', (text) => {
		expect(check(text)).toBe(true);
	});

	it.each(['a‸b', '‸`ab`', '`ab`‸', '`ab`‸ c', '```\nab\n```\nc‸', '$a‸b$'])('is not in code: %j', (text) => {
		expect(check(text)).toBe(false);
	});
});

describe('describeNodes', () => {
	it('lists nested nodes without the text of the note', () => {
		const state = EditorState.create({ doc: '$$\nx\n$$', extensions: [fakeMarkdown] });
		expect(describeNodes(state, 3)).toEqual([
			'-3..-1 HyperMD-math',
			'  -3..-1 formatting_formatting-math_formatting-math-begin_keyword_math_math-block',
			'0..1 HyperMD-math',
			'  0..1 math',
			'2..4 HyperMD-math',
			'  2..4 formatting_formatting-math_formatting-math-end_keyword_math_math-',
		]);
	});
});
