import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Typist } from './typing';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

/** Types over what is between the two `‸` of `text`. */
function type(keys: string, text: string): string {
	return new Typist(text).type(keys).text;
}

describe('keys on a selection in a formula', () => {
	it.each([
		['U', '\\underbrace{a+b}_{‸}=c'],
		['Un⇥', '\\underbrace{a+b}_{n}‸=c'],
		['O', '\\overbrace{a+b}^{‸}=c'],
		['C', '\\cancel{a+b}‸=c'],
		['X', '\\xcancel{a+b}‸=c'],
		['V', 'V‸=c'],
		['C↶', '«a+b»=c'],
		['C↶X', '\\xcancel{a+b}‸=c'],
	])('%s gives %s', (keys, expected) => {
		expect(type(keys, '$‸a+b‸=c$')).toBe(`$${expected}$`);
		expect(type(keys, '$$\n‸a+b‸=c\n$$')).toBe(`$$\n${expected}\n$$`);
	});

	it('types over what the plugin selected', () => {
		expect(type('int⇥f⇥X', '$‸$')).toBe('$\\int f\\,dX‸$');
		expect(type('colorC', '$‸$')).toBe('$\\textcolor{C‸}{}$');
	});

	it('wraps what the user selected, also when it fills a hole', () => {
		const typist = new Typist('$‸$').type('fraca+b').select('a+b').type('U');
		expect(typist.text).toBe('$\\frac{\\underbrace{a+b}_{‸}}{}$');
		expect(typist.type('n⇥⇥c').text).toBe('$\\frac{\\underbrace{a+b}_{n}}{c‸}$');
	});

	it('needs math at both ends', () => {
		expect(type('U', '$\\text{‸ab‸}$')).toBe('$\\text{U‸}$');
		expect(type('U', '‸a $b‸$')).toBe('U‸$');
	});
});

describe('keys on a selection in text', () => {
	it('puts a color around it', () => {
		expect(type('C', '이 ‸글자‸는')).toBe('이 <span style="color: «orange»;">글자</span>는');
		expect(type('Cgreen⇥,', '이 ‸글자‸는')).toBe('이 <span style="color: green;">글자</span>,‸는');
		expect(type('C', '‸a $x$‸')).toBe('<span style="color: «orange»;">a $x$</span>');
		expect(type('U', '‸글자‸')).toBe('U‸');
	});

	it.each([
		['‸a\nb‸\nc', '> a\n> b‸\nc'],
		['x ‸a\nb‸ y\nc', '> x a\n> b y‸\nc'],
		['‸a\nb\n‸c', '> a\n> b‸\nc'],
		['‸a\n\nb‸', '> a\n> \n> b‸'],
		['> ‸a\n> b‸', '> > a\n> > b‸'],
	])('quotes the selected lines: %j', (text, expected) => {
		expect(type('>', text)).toBe(expected);
	});

	it('leaves code alone', () => {
		expect(type('C', '`‸ab‸`')).toBe('`C‸`');
		expect(type('>', '```\n‸ab‸\n```')).toBe('```\n>‸\n```');
	});
});
