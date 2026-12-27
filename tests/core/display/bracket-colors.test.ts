import { describe, expect, it } from 'vitest';
import { colorBrackets, pairAt } from '../../../src/core/display/bracket-colors';

/** Puts the colour in front of each bracket, `!` for one without a partner. */
function paint(source: string): string {
	const marks = new Map(colorBrackets(source).map(({ from, color }) => [from, color ?? '!']));
	return source.replace(/[^]/g, (char, index: number) => `${marks.get(index) ?? ''}${char}`);
}

// The cases of Latex Suite (tests/highlight-brackets.test.ts), and more.
describe('colorBrackets', () => {
	it.each([
		['\\frac{1}{2', '\\frac0{10}!{2'],
		['(())', '0(1(1)0)'],
		['[[[[]]]]', '0[1[2[0[0]2]1]0]'],
		['\\{\\}', '0\\{0\\}'],
		['\\lvert\\rvert', '0\\lvert0\\rvert'],
		['[[]] E[E[X|Y]] [([])]', '0[1[1]0] E0[E1[X|Y1]0] 0[1(2[2]1)0]'],
		['\\langle  \\rangle', '0\\langle  0\\rangle'],
		['\\left(a(b)\\right)', '0\\left(a1(b1)0\\right)'],
		['\\left(a(b)', '!\\left(a0(b0)'],
		['[0,1)+(a)', '![0,1!)+0(a0)'],
		['(a{b)c}', '!(a0{b!)c0}'],
		['\\sqrt[3]{x}\\\\[1em]', '\\sqrt0[30]0{x0}\\\\0[1em0]'],
		['\\text{(a) x}+(b', '\\text0{(a) x0}+!(b'],
		['\\begin{matrix}(a\\end{matrix})', '\\begin0{matrix0}!(a\\end0{matrix0}!)'],
		['a}b', 'a!}b'],
	])('%j becomes %j', (source, expected) => {
		expect(paint(source)).toBe(expected);
	});
});

describe('pairAt', () => {
	const pairOf = (text: string): string | null => {
		const [before = '', selected = '', after] = text.split('‸');
		const source = text.replace(/‸/g, '');
		const to = before.length + (after === undefined ? 0 : selected.length);
		const pair = pairAt(source, { from: before.length, to });
		return pair && source.slice(pair.open.from, pair.close.to);
	};

	it.each<[string, string | null]>([
		['((‸))', '()'],
		['(a(b)‸)', '(b)'],
		['(a(b)c‸)', '(a(b)c)'],
		['\\lvert Ax - y‸ \\rvert', '\\lvert Ax - y \\rvert'],
		['(E=mc‸^2})', '(E=mc^2})'],
		['a‸b', null],
		['(a) b‸', null],
		['a‸+(b)+(c)‸', '(b)'],
		['(a‸b‸)', null],
	])('in %j it is %j', (text, expected) => {
		expect(pairOf(text)).toBe(expected);
	});
});
