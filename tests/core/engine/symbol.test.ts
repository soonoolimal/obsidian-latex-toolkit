import { describe, expect, it } from 'vitest';
import { firstSymbolLength, opensScript, symbolBefore } from '../../../src/core/engine/symbol';

describe('symbolBefore', () => {
	it.each(['x', '2x', '\\alpha', 'a\\ell', "x'", 'x_{i}', 'x_i', 'x_{i}^{\\top}', '\\mathbf{x}', '\\hat{\\mathbf{x}}', '\\mathbb{R}'])(
		'finds a letter in %s',
		(source) => expect(symbolBefore(source)?.isLetter).toBe(true),
	);

	it.each([
		'2',
		'(x)',
		'\\left(x\\right)',
		'\\left|x\\right|',
		'\\lvert x\\rvert',
		'\\{x\\}',
		'\\log',
		'\\sum',
		'\\nabla',
		'\\operatorname{Var}',
		'\\frac{a}{b}',
		'\\sqrt[3]{x}',
		'\\end{bmatrix}',
	])('finds something else in %s', (source) => expect(symbolBefore(source)?.isLetter).toBe(false));

	it.each([
		'',
		'x=',
		'x+',
		'(',
		'\\left(',
		'\\left|',
		'\\{',
		'x\\mid',
		'x\\leq',
		'a &',
		'a \\\\',
		'x\\,',
		',',
		'x ',
		'\\displaystyle',
		'\\begin{align*}',
		'\\overset{(a)}{=}',
		'\\frac{',
		'x_{',
	])('finds nothing in %j', (source) => expect(symbolBefore(source)).toBeNull());

	it('tells where the scripts are', () => {
		const source = "x'_{ij}^2";
		const symbol = symbolBefore(source);
		expect(symbol?.end).toBe(1);
		expect(symbol?.primeEnd).toBe(2);
		expect(symbol?.scripts['_']).toEqual({ start: 2, end: 7, content: { from: 4, to: 6 }, hasBraces: true });
		expect(symbol?.scripts['^']).toEqual({ start: 7, end: 9, content: { from: 8, to: 9 }, hasBraces: false });
	});
});

describe('firstSymbolLength', () => {
	it.each([
		['xy', 1],
		['1', 1],
		['\\alpha', 6],
		['\\nabla_{', 6],
		['\\mathbb{E}[', 10],
		['\\hat{\\mathbf{x}}y', 16],
		['\\log', 0],
		['\\frac{', 0],
		['+', 0],
		['(', 0],
		['\\operatorname{Var}[', 0],
		['', 0],
	])('%s: %i', (source, length) => expect(firstSymbolLength(source)).toBe(length));
});

it('opensScript', () => {
	expect(['x_{', '^{', '\\max_{'].map(opensScript)).toEqual([true, true, true]);
	expect(['x{', 'x_{i', 'x\\_{', ''].map(opensScript)).toEqual([false, false, false, false]);
});
