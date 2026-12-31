import { describe, expect, it } from 'vitest';
import { bracketPairs } from '../../../src/core/tex/pairs';

/** The pairs as text, inner ones first. */
function pairs(source: string): string[] {
	return bracketPairs(source).map(({ open, close }) => source.slice(open.from, close.to));
}

describe('bracketPairs', () => {
	it.each<[string, string[]]>([
		['f(x)+[y]', ['(x)', '[y]']],
		['(a(b))', ['(b)', '(a(b))']],
		['\\left(a\\right)', ['\\left(a\\right)']],
		['\\left.a\\right|', ['\\left.a\\right|']],
		['\\left[0,1\\right)', ['\\left[0,1\\right)']],
		['\\big(a)\\big)', ['\\big(a)\\big)']],
		['\\{a\\}\\langle b\\rangle\\lVert c\\rVert', ['\\{a\\}', '\\langle b\\rangle', '\\lVert c\\rVert']],
		['(a\\frac{(b)}{c)}d)', ['(b)', '(a\\frac{(b)}{c)}d)']],
		['(\\begin{matrix}(a\\end{matrix})', ['(\\begin{matrix}(a\\end{matrix})']],
		['\\sqrt[3]{x}\\\\[1em]', []],
		['\\sqrt [3]{x}\\\\*[ 1 em ]', []],
		// MathJax takes a `[` for the gap of a row only right behind `\\\\`.
		['a \\\\\n[b]', ['[b]']],
		['a \\\\ [1em]', ['[1em]']],
		['a \\\\* [b]', ['[b]']],
		['a \\\\[b]', ['[b]']],
		['\\lbrace a\\rbrace\\lbrack b\\rbrack\\ulcorner c\\urcorner', ['\\lbrace a\\rbrace', '\\lbrack b\\rbrack', '\\ulcorner c\\urcorner']],
		['[0,1)', []],
		['(a', []],
		['\\xmapsto[a]{b}\\xRightarrow [c]{d}', []],
		// What MathJax does not read holds no brackets.
		['(a % (b\n+ c)', ['(a % (b\n+ c)']],
		['(a % )\n)', ['(a % )\n)']],
		['\\verb|(| (x)', ['(x)']],
		['(\\mathbf{a % (}) b', ['(\\mathbf{a % (})']],
	])('in %j', (source, expected) => {
		expect(pairs(source)).toEqual(expected);
	});

	it('knows the bars of each pair', () => {
		const source = '(a\\mid(b\\mid c)x_\\mid y_{\\mid}\\;\\middle|\\;)';
		expect(bracketPairs(source).map(({ bars }) => bars.map(({ from }) => from))).toEqual([[8], [2]]);
		const sized = '\\left(a\\;\\middle\\|\\;b\\middle|c\\right)';
		const bars = bracketPairs(sized)[0]?.bars.map(({ from, to, sign }) => [sized.slice(from, to), sign]);
		expect(bars).toEqual([
			['\\;\\middle\\|\\;', '\\|'],
			['\\middle|', '|'],
		]);
	});

	it('tells when a cell ends between the brackets', () => {
		const isSplit = (source: string): boolean | undefined => bracketPairs(source)[0]?.isSplit;
		expect(isSplit('(a & b)')).toBe(true);
		expect(isSplit('(a \\\\ b)')).toBe(true);
		expect(isSplit('(a) & (b)')).toBe(false);
		expect(isSplit('(\\begin{matrix}1&2\\end{matrix})')).toBe(false);
	});
});
