import { describe, expect, it } from 'vitest';
import {
	CLOSING,
	CLOSING_OF,
	dropSpace,
	dropSpaces,
	endsFormula,
	isLength,
	isOpening,
	rowBreakAtEnd,
	rowBreakAtStart,
	spacesAtEnd,
	tokenize,
} from '../../../src/core/tex/tokens';

describe('tokenize', () => {
	it('keeps a command and its backslash together', () => {
		expect(tokenize('\\alpha_i\\\\\\ x\\{')).toEqual(['\\alpha', '_', 'i', '\\\\', '\\ ', 'x', '\\{']);
	});
});

describe('the brackets', () => {
	it('lists what closes each one', () => {
		expect(CLOSING_OF.get('(')).toBe(')');
		expect(CLOSING_OF.get('\\langle')).toBe('\\rangle');
		expect(CLOSING_OF.has('{')).toBe(false);
		expect(CLOSING.has('\\}')).toBe(true);
		expect(CLOSING.has('}')).toBe(false);
	});

	it.each([
		['(', 'x'],
		['[', ''],
		['\\{', '='],
		['\\langle', ''],
		['{', '\\frac'],
		['.', '\\left'],
		['|', '\\left'],
		[')', '\\left'],
		['(', '\\big'],
		['|', '\\Biggl'],
	])('%j after %j opens', (token, before) => {
		expect(isOpening(token, before)).toBe(true);
	});

	it.each([
		[')', 'x'],
		['|', 'x'],
		['x', '('],
		['(', '\\right'],
		['.', '\\right'],
		['|', '\\middle'],
		['|', '\\big'],
		['(', '\\bigr'],
		['\\left', 'x'],
	])('%j after %j does not open', (token, before) => {
		expect(isOpening(token, before)).toBe(false);
	});
});

describe('isLength', () => {
	it.each(['0.5em', '6pt', ' 1 ex ', '-0.2em', '.5em', '1,5em'])('takes %j', (text) => {
		expect(isLength(text)).toBe(true);
	});

	it.each(['', '0.5', 'em', '1rem', '1 em 2', '[1em]', '0..5em'])('refuses %j', (text) => {
		expect(isLength(text)).toBe(false);
	});
});

describe('the end of a row', () => {
	const atStart = (text: string): string => text.slice(0, rowBreakAtStart(text));

	it.each([
		['\\\\x', '\\\\'],
		['\\\\*x', '\\\\*'],
		['\\\\[0.5em]x', '\\\\[0.5em]'],
		['\\\\*[ -1,5 pt ]x', '\\\\*[ -1,5 pt ]'],
		// MathJax takes a `[` for the gap only right behind `\\` or `\\*`.
		['\\\\ [0.5em]', '\\\\'],
		['\\\\\n[0.5em]', '\\\\'],
		['\\\\* [0.5em]', '\\\\*'],
		// A bracket that holds no length is the start of the next row.
		['\\\\[x]', '\\\\'],
		['\\\\[0,1]', '\\\\'],
		['\\\\[]', '\\\\'],
		// No row ends here.
		['x \\\\', ''],
		['\\[1em]', ''],
	])('%j ends its row with %j', (text, expected) => {
		expect(atStart(text)).toBe(expected);
	});

	it.each([
		['x \\\\', 2],
		['x \\\\*', 2],
		['x \\\\[0.5em]', 2],
		['\\\\\\\\', 2],
		['x', -1],
		['x \\\\ ', -1],
		['x \\\\ [0.5em]', -1],
		['x \\\\[y]', -1],
		// `\\` and `\[`, not `\` and `\\[`.
		['x\\\\\\[0.5em]', -1],
		['\\\\\\', -1],
	])('finds it at the end of %j: %j', (text, expected) => {
		expect(rowBreakAtEnd(text)).toBe(expected);
	});
});

describe('spaces at the end', () => {
	it.each([
		['x', 0],
		['x ', 1],
		['x  \t', 3],
		['', 0],
		['  ', 2],
		// The space of `\ ` is a part of the command.
		['x,\\ ', 0],
		['x,\\  ', 1],
		// After `\\`, a space is only a space.
		['x \\\\ ', 1],
		['x \\\\\\ ', 0],
		['x \\\\\\  ', 1],
	])('%j has %j', (text, expected) => {
		expect(spacesAtEnd(text)).toBe(expected);
	});

	it('drops them all, or only one', () => {
		expect(dropSpaces('x   ')).toBe('x');
		expect(dropSpaces('x,\\   ')).toBe('x,\\ ');
		expect(dropSpace('x  ')).toBe('x ');
		expect(dropSpace('x,\\ ')).toBe('x,\\ ');
		expect(dropSpace('x,\\  ')).toBe('x,\\ ');
		expect(dropSpace('x')).toBe('x');
		expect(dropSpace('x\t')).toBe('x\t');
	});
});

describe('endsFormula', () => {
	it.each(['x', 'x ', 'a = b', '\\frac{a}{b}', 'f(x)', '\\right)', '\\right.', 'x\\}', 'x^2', '\\alpha', '\\big)', 'a\n  b'])(
		'a formula stands at the end of %j',
		(text) => {
			expect(endsFormula(text)).toBe(true);
		},
	);

	it.each([
		// Nothing yet.
		...['', '  ', '\n'],
		// A cell or a row begins.
		...['a &', 'a & ', 'a \\\\', 'a \\\\ ', 'a \\\\*', 'a \\\\[0.5em]', 'a \\\\[0.5em] '],
		// A gap.
		...['a \\qquad', 'a \\quad ', 'a,\\ ', 'a \\;', 'a \\,'],
		// A bracket or a group opens.
		...['(', 'f(', '[', '\\{', '\\langle', '\\lVert ', '{', 'x_{', '\\frac{', '\\left(', '\\left.', '\\left|', '\\bigl[', '\\Big('],
		// An environment begins.
		...['\\begin{align}', '\\begin{align*} ', '\\begin{array}{cc}', '\\begin{array}[t]{cc}', '\\begin{alignat}{2}'],
	])('no formula stands at the end of %j', (text) => {
		expect(endsFormula(text)).toBe(false);
	});
});
