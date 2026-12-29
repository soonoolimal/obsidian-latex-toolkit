import { describe, expect, it } from 'vitest';
import { hasLabel, type LabelSizes, resizeLabels } from '../../../src/core/display/label-size';

const SIZES: LabelSizes = new Map([
	['underbrace', 'large'],
	['overbrace', 'large'],
	['xrightarrow', 'large'],
	['xleftarrow', 'large'],
]);
const resize = (tex: string): string => resizeLabels(tex, SIZES);

describe('resizeLabels', () => {
	it.each([
		['\\underbrace{x+y}_{1}', '\\underbrace{x+y}_{\\large 1}'],
		['\\overbrace{x}^{n}', '\\overbrace{x}^{\\large n}'],
		['\\underbrace{x}_{a}^{b}', '\\underbrace{x}_{\\large a}^{\\large b}'],
		['\\underbrace{x}\\limits_{a}', '\\underbrace{x}\\limits_{\\large a}'],
		['\\underbrace{ x } _ { a }', '\\underbrace{ x } _ {\\large  a }'],
		['\\underbrace x_{1}', '\\underbrace x_{\\large 1}'],
		['\\underbrace{\\frac{a}{b}}_{\\text{why}} + c_{1}', '\\underbrace{\\frac{a}{b}}_{\\large \\text{why}} + c_{1}'],
		['\\underbrace{x}_{%}\n1}', '\\underbrace{x}_{\\large %}\n1}'],
	])('sets the size of the label of a brace: %j', (tex, expected) => {
		expect(resize(tex)).toBe(expected);
	});

	it.each([
		['\\underbrace{x}_1', '\\underbrace{x}_{\\large 1}'],
		['\\underbrace{x}_a^b c', '\\underbrace{x}_{\\large a}^{\\large b} c'],
		['\\overbrace{x}^가', '\\overbrace{x}^{\\large 가}'],
	])('puts braces around a label of one letter or digit: %j', (tex, expected) => {
		expect(resize(tex)).toBe(expected);
	});

	// Only MathJax knows where such a label ends. Some it draws and some it refuses, and so it stays.
	it.each([
		'\\underbrace{x}_\\alpha y',
		'\\underbrace{x}_\\text{why} y',
		'\\underbrace{x}_\\frac12 z',
		'\\underbrace{x}_\\left( y \\right)',
		'\\underbrace{x}_\\\\',
		'\\underbrace{x}_( y',
		'\\xrightarrow \\alpha b',
		'\\xrightarrow \\text{a} b',
	])('leaves a label without braces that is more than that: %j', (tex) => {
		expect(resize(tex)).toBe(tex);
	});

	it.each([
		['\\underbrace{x % note}_{a}', '\\underbrace{x % note}_{\\large a}'],
		['\\underbrace{x}_{a % b}\nc}', '\\underbrace{x}_{\\large a % b}\nc}'],
		['\\xrightarrow[a]{b % c}', '\\xrightarrow[\\large a]{\\large b % c}'],
	])('reads a comment as MathJax does: %j', (tex, expected) => {
		expect(resize(tex)).toBe(expected);
	});

	it.each([
		['\\xrightarrow{a}', '\\xrightarrow{\\large a}'],
		['\\xrightarrow[b]{a}', '\\xrightarrow[\\large b]{\\large a}'],
		['\\xrightarrow[{b]}]{a}', '\\xrightarrow[\\large {b]}]{\\large a}'],
		['\\xrightarrow[b]{}', '\\xrightarrow[\\large b]{}'],
		['\\xleftarrow a b', '\\xleftarrow {\\large a} b'],
		['\\xrightarrow[a] \\frac12', '\\xrightarrow[\\large a] \\frac12'],
	])('sets the size of the labels of an arrow: %j', (tex, expected) => {
		expect(resize(tex)).toBe(expected);
	});

	it('finds braces in braces and in labels', () => {
		expect(resize('\\underbrace{\\underbrace{a}_{1}}_{2}')).toBe('\\underbrace{\\underbrace{a}_{\\large 1}}_{\\large 2}');
		expect(resize('\\underbrace{a}_{\\xrightarrow{b}}')).toBe('\\underbrace{a}_{\\large \\xrightarrow{\\large b}}');
	});

	it.each([
		'\\underbrace{x}_{\\large 1}',
		'\\underbrace{x}_{\\text{a \\small b}}',
		'\\underbrace{x}_{\\displaystyle \\sum}',
		'\\underbrace{x}_{\\footnotesize 1}',
		'\\xrightarrow[\\Large b]{\\tiny a}',
		'\\underbrace{x}_{}',
		'\\underbrace{x}',
		'{\\underbrace{x}}_{1}',
		'\\overset{a}{b}_{1}',
		'\\xRightarrow{a}',
		'\\underbrace{x',
		'\\underbrace{x}_{1',
		'\\underbrace{x}_',
		'\\xrightarrow[a',
		'% \\underbrace{x}_{1}',
		'\\verb|\\underbrace{x}_{1}|',
		'\\underbrace{x}_{ % a\n}',
		'',
	])('leaves %j alone', (tex) => {
		expect(resize(tex)).toBe(tex);
	});

	it('uses the size of each command', () => {
		const sizes: LabelSizes = new Map([
			['underbrace', 'small'],
			['xRightarrow', 'LARGE'],
		]);
		expect(resizeLabels('\\underbrace{x}_{1}\\overbrace{x}^{1}\\xRightarrow{a}', sizes)).toBe(
			'\\underbrace{x}_{\\small 1}\\overbrace{x}^{1}\\xRightarrow{\\LARGE a}',
		);
	});
});

describe('hasLabel', () => {
	it.each(['underbrace', 'overbrace', 'xrightarrow', 'xLeftrightarrow', 'xmapsto', 'xrightharpoonup'])('knows %s', (name) => {
		expect(hasLabel(name)).toBe(true);
	});

	it.each(['overset', 'xi', 'x', 'rightarrow', '\\underbrace', ''])('does not support %j', (name) => {
		expect(hasLabel(name)).toBe(false);
	});
});
