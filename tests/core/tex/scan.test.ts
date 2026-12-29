import { describe, expect, it } from 'vitest';
import { nextLineStart, quoteDepth, quotePrefixLength } from '../../../src/core/tex/lines';
import { environmentEnd, scanTex, type TexContext } from '../../../src/core/tex/scan';

/** `‸` marks the cursor. */
function scan(text: string): TexContext {
	return scanTex(text.replace('‸', ''), text.indexOf('‸'));
}

describe('scanTex', () => {
	it.each([
		['x+‸y', []],
		['\\begin{align*}\nx&=‸', ['align*']],
		['\\begin{align*}\nf=\\begin{cases}\n‸', ['align*', 'cases']],
		['\\begin{align*}\nf=\\begin{cases}\na\n\\end{cases}‸', ['align*']],
		['\\begin{align*}x\\end{align*}‸', []],
		['\\begin{cases} \\frac{a\\end{cases}‸', []],
		['\\begin{align*}\na % \\end{align*}\n‸', ['align*']],
		['\\verb|\\begin{align}| ‸', []],
	])('finds the environments of %j', (text, expected) => {
		expect(scan(text).environments).toEqual(expected);
	});

	it.each([
		['\\begin{align*}\nx ‸&= y', 0],
		['\\begin{align*}\nx &= y‸', 1],
		['\\begin{align*}\nx &= y \\\\\nz‸', 0],
		['\\begin{align*}\nx &= y \\\\[0.5em]\nz &‸', 1],
		['\\begin{align*}\nx &= \\begin{bmatrix} a & b & c \\end{bmatrix}‸', 1],
		['\\begin{align*}\na \\& b‸', 0],
		['\\begin{align*}\na % & b\n&c‸', 1],
		['\\begin{align*}\na &= \\text{50% of} b \\\\\nc &‸', 1],
		['\\begin{align*}\na & \\verb|&| ‸', 1],
		['\\begin{align*}\n&\\substack{a \\\\ b}‸', 1],
	])('counts the cells before the cursor in %j', (text, expected) => {
		expect(scan(text).cellsBefore).toBe(expected);
	});

	it.each([
		['x‸', 0],
		['\\frac{a}{b‸}', 1],
		['x_{y_{i‸}}', 2],
		['\\{x‸\\}', 0],
		['{\\begin{cases} \\sqrt{x‸', 1],
		['\\frac{a % x}{b‸', 1],
		// In a script, MathJax does not see the brace behind the `%`.
		['x_{a % b} ‸', 1],
		['\\verb|{| ‸', 0],
	])('counts the open braces in %j', (text, expected) => {
		expect(scan(text).braceDepth).toBe(expected);
	});

	it.each([
		['\\text{if ‸', 'text', '\\text'],
		['\\text{if}‸', 'math', null],
		['\\text{50% of} ‸', 'math', null],
		// What MathJax does not read stays as typed.
		['\\text{50% of‸', 'name', '%'],
		['\\text{50% of‸} b', 'name', '%'],
		['a % b‸', 'name', '%'],
		['a %‸ b\nc', 'name', '%'],
		['a ‸% b', 'math', null],
		['a % b\n‸c', 'math', null],
		['a \\% b‸', 'math', null],
		['\\verb|a‸b| c', 'name', '\\verb'],
		['\\verb|ab‸', 'name', '\\verb'],
		['\\verb‸', 'name', '\\verb'],
		['\\verb|ab|‸ c', 'math', null],
		['\\text {if {so‸', 'text', '\\text'],
		['\\begin{ali‸', 'name', '\\begin'],
		['\\begin{ali‸}', 'name', '\\begin'],
		['\\end{‸', 'name', '\\end'],
		['\\begin{array}{c‸', 'name', '\\begin'],
		['\\begin{array}[t]{c‸', 'name', '\\begin'],
		['\\begin{array}{cc} a‸', 'math', null],
		['\\begin{cases}{a‸', 'math', null],
		['\\textcolor{gr‸', 'name', '\\textcolor'],
		['\\textcolor{gray}{x‸', 'math', null],
		['\\colorbox{gray}{x‸', 'text', '\\colorbox'],
		['x \\tag{1‸', 'name', '\\tag'],
		['\\operatorname*{arg‸', 'name', '\\operatorname*'],
		['\\operatorname{Var}[X‸', 'math', null],
		['\\text x{y‸', 'math', null],
		['\\mathbf{x‸', 'math', null],
		['\\constructor{x‸', 'math', null],
	])('reads the mode of %j', (text, mode, argumentOf) => {
		expect(scan(text)).toMatchObject({ mode, argumentOf });
	});

	it('knows where the row starts', () => {
		const text = '\\begin{align*}\na \\\\[1em]\n&b';
		expect(scanTex(text, text.length).rowStart).toBe(text.indexOf('\n&b'));
		expect(scan('ab‸').rowStart).toBe(0);
	});

	it.each([
		['\\begin{align*}a \\\\‸ [1em] b', 'a gap that stands apart'],
		['\\begin{align*}a \\\\*‸\n[1em] b', 'a gap on the next line'],
		['\\begin{align*}a \\\\‸[b] c', 'a bracket that holds no length'],
		['\\begin{array}{cc}‸ a', 'the argument of the environment'],
		['\\begin{array}[t]{cc}‸ a', 'both arguments'],
		['\\begin{alignat}{2}‸\na', 'the argument of alignat'],
	])('starts the row at the mark in %j: %s', (text) => {
		const source = text.replace('‸', '');
		expect(scanTex(source, source.length).rowStart).toBe(text.indexOf('‸'));
	});

	it('stops at a lone backslash', () => {
		expect(scan('x\\‸').mode).toBe('math');
	});
});

describe('nextLineStart', () => {
	it.each([
		['x', ''],
		['> x', '> '],
		['- x', '  '],
		['\t12. x', '\t    '],
		['> - x', '>   '],
		['-x', ''],
	])('of %j is %j', (line, expected) => {
		expect(nextLineStart(line)).toBe(expected);
	});
});

describe('environmentEnd', () => {
	it('skips environments that open and close on the way', () => {
		const source = '\\begin{align}x\\begin{cases}y\\end{cases}\\end{align}';
		expect(environmentEnd(source, source.indexOf('x'))?.to).toBe(source.length);
		expect(environmentEnd(source, source.indexOf('y'))?.from).toBe(source.indexOf('\\end{cases}'));
		expect(environmentEnd('x', 0)).toBeNull();
	});
});

describe('quote marks', () => {
	it('counts them', () => {
		expect(quoteDepth('$$')).toBe(0);
		expect(quoteDepth('> $$')).toBe(1);
		expect(quoteDepth('> > $$')).toBe(2);
	});

	it('takes at most as many as the formula has', () => {
		expect(quotePrefixLength('> \\alpha', 1)).toBe(2);
		expect(quotePrefixLength('>\\alpha', 1)).toBe(1);
		expect(quotePrefixLength('> > x', 1)).toBe(2);
		expect(quotePrefixLength('> x', 0)).toBe(0);
		expect(quotePrefixLength('x', 1)).toBe(0);
	});
});
