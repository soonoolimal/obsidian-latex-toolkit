import { EditorState } from '@codemirror/state';
import { describe, expect, it } from 'vitest';
import { getCursorContext, type CursorContext } from '../../src/editor/context';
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
});
