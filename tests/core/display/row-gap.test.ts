import { describe, expect, it } from 'vitest';
import { readEnvironments, widenRows } from '../../../src/core/display/row-gap';

const GAP = { size: '0.5em', environments: readEnvironments('align gather cases') };
const widen = (tex: string): string => widenRows(tex, GAP);

describe('widenRows', () => {
	it.each([
		['\\begin{align}\na \\\\\nb\n\\end{align}', '\\begin{align}\na \\\\[0.5em]\nb\n\\end{align}'],
		['\\begin{align*}a\\\\b\\end{align*}', '\\begin{align*}a\\\\[0.5em]b\\end{align*}'],
		['\\begin{gather}a\\\\b\\\\c\\end{gather}', '\\begin{gather}a\\\\[0.5em]b\\\\[0.5em]c\\end{gather}'],
		['f=\\begin{cases}a&b\\\\c&d\\end{cases}', 'f=\\begin{cases}a&b\\\\[0.5em]c&d\\end{cases}'],
		['\\begin{align}a\\\\*b\\end{align}', '\\begin{align}a\\\\*[0.5em]b\\end{align}'],
		['\\begin{align}a\\\\ % note\nb\\end{align}', '\\begin{align}a\\\\[0.5em] % note\nb\\end{align}'],
		['\\begin{align}a&\\{b\\\\c\\}\\end{align}', '\\begin{align}a&\\{b\\\\[0.5em]c\\}\\end{align}'],
		['\\begin{align}a &= \\text{50% of} b \\\\ c\\end{align}', '\\begin{align}a &= \\text{50% of} b \\\\[0.5em] c\\end{align}'],
		['\\begin{align}\\frac{a % x}{b} \\\\ c\\end{align}', '\\begin{align}\\frac{a % x}{b} \\\\[0.5em] c\\end{align}'],
		// A `}` closes a brace, not an environment.
		['\\begin{align}a } \\\\ b\\end{align}', '\\begin{align}a } \\\\[0.5em] b\\end{align}'],
		['\\begin{align}x \\in [0,1) \\\\ y\\end{align}', '\\begin{align}x \\in [0,1) \\\\[0.5em] y\\end{align}'],
		['\\begin{align}\\sqrt[3]{x} \\\\ y\\end{align}', '\\begin{align}\\sqrt[3]{x} \\\\[0.5em] y\\end{align}'],
		['\\left[\\begin{cases}a\\\\b\\end{cases}\\right]', '\\left[\\begin{cases}a\\\\[0.5em]b\\end{cases}\\right]'],
		['\\xrightarrow[{\\begin{cases}a\\\\b\\end{cases}}]{c}', '\\xrightarrow[{\\begin{cases}a\\\\[0.5em]b\\end{cases}}]{c}'],
	])('widens the rows of a listed environment: %j', (tex, expected) => {
		expect(widen(tex)).toBe(expected);
	});

	it.each([
		'\\begin{bmatrix}1\\\\2\\end{bmatrix}',
		'\\begin{aligned}a\\\\b\\end{aligned}',
		'\\begin{align}\\begin{bmatrix}1\\\\2\\end{bmatrix}\\end{align}',
		'\\begin{align}\\sum_{\\substack{a\\\\b}}\\end{align}',
		'\\begin{align}\\text{a\\\\b}\\end{align}',
		'\\begin{align}a \\verb|\\\\| b\\end{align}',
		'\\begin{align}a % \\\\ x\nb\\end{align}',
		'a\\\\b',
	])('leaves other rows alone: %j', (tex) => {
		expect(widen(tex)).toBe(tex);
	});

	it('only looks at the innermost environment', () => {
		const tex = '\\begin{align}a\\\\\\begin{bmatrix}1\\\\2\\end{bmatrix}\\\\b\\end{align}';
		expect(widen(tex)).toBe('\\begin{align}a\\\\[0.5em]\\begin{bmatrix}1\\\\2\\end{bmatrix}\\\\[0.5em]b\\end{align}');
	});

	it.each(['\\\\[1em]', '\\\\[0pt]', '\\\\*[1em]', '\\\\[ 1.5 em ]', '\\\\[-0.2em]', '\\\\[+.5em]'])(
		'keeps a gap that was written: %j',
		(end) => {
			const tex = `\\begin{align}a${end}b\\end{align}`;
			expect(widen(tex)).toBe(tex);
		},
	);

	// MathJax ends an option at the first `]` outside braces, so the `]` of a gap would end it.
	it.each([
		'\\xrightarrow[\\begin{cases}a\\\\b\\end{cases}]{c}',
		'\\sqrt [\\begin{cases}a\\\\b\\end{cases}]{c}',
		'{\\xleftarrow[x\\begin{align}a\\\\b\\end{align}',
	])('adds no gap in the option of a command: %j', (tex) => {
		expect(widen(tex)).toBe(tex);
	});

	// MathJax takes a `[` right behind `\\` for the gap, and refuses the formula when it holds no length.
	it.each(['\\\\[x]&b', '\\\\*[x]&b', '\\\\[1em', '\\\\[', '\\\\[]b'])('adds no gap where a bracket stands right behind: %j', (rest) => {
		const tex = `\\begin{align}a${rest}\\end{align}`;
		expect(widen(tex)).toBe(tex);
	});

	// MathJax reads a `[` as the gap only right behind `\\` or `\\*`.
	it.each([
		['\\\\\n[x]&b', '\\\\[0.5em]\n[x]&b'],
		['\\\\ [0,1]', '\\\\[0.5em] [0,1]'],
		['\\\\ [1em]', '\\\\[0.5em] [1em]'],
		['\\\\\n[1em]', '\\\\[0.5em]\n[1em]'],
		['\\\\* [1em]', '\\\\*[0.5em] [1em]'],
	])('does not take a bracket for a gap: %j', (rest, expected) => {
		expect(widen(`\\begin{align}a${rest}\\end{align}`)).toBe(`\\begin{align}a${expected}\\end{align}`);
	});

	it.each(['\\\\\\end{align}', '\\\\\n\\end{align}', '\\\\ % note\n% note\n\\end{align}'])(
		'leaves the last row alone: %j',
		(end) => {
			const tex = `\\begin{align}a${end}`;
			expect(widen(tex)).toBe(tex);
		},
	);

	it('leaves comments alone', () => {
		const tex = '\\begin{align}a % \\\\ b } \\end{align}\n c\\end{align}';
		expect(widen(tex)).toBe(tex);
		expect(widen('\\begin{align}5\\% \\\\ b\\end{align}')).toBe('\\begin{align}5\\% \\\\[0.5em] b\\end{align}');
	});

	it('is quick with many percent signs', () => {
		const tex = `\\begin{align}a\\\\${'%'.repeat(5000)}\nb\\end{align}`;
		expect(widen(tex)).toContain('\\\\[0.5em]%');
	});

	it('changes nothing without environments', () => {
		const tex = '\\begin{align}a\\\\b\\end{align}';
		expect(widenRows(tex, { size: '0.5em', environments: readEnvironments('') })).toBe(tex);
	});
});

describe('readEnvironments', () => {
	it.each(['align,gather', ' align , gather ', 'align*, gather,', '\\align gather'])('reads %j', (list) => {
		expect([...readEnvironments(list)]).toEqual(['align', 'gather']);
	});
});
