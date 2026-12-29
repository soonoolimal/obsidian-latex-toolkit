import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Typist } from './typing';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const press = (text: string, keys: string): string => new Typist(text).type(keys).text;

describe('Tab', () => {
	it.each([
		// Behind the next closing bracket.
		['$f(x‸)$', '$f(x)‸$'],
		['$E_{filler‸}=mc^2$', '$E_{filler}‸=mc^2$'],
		['$$\n\\text{a‸ b} c\n$$', '$$\n\\text{a b}‸ c\n$$'],
		['$$\n\\left(\\frac{a‸}{b}\\right)\n$$', '$$\n\\left(\\frac{a}‸{b}\\right)\n$$'],
		// Out of an inline formula, but not from the middle.
		['$x‸$ y', '$x$‸ y'],
		['$$x‸$$ y', '$$x$$‸ y'],
		['$x‸=1$ y', '$x<tab>‸=1$ y'],
		// Out of an environment first.
		['$$\n\\begin{align*}\na‸\n\\end{align*}\n$$', '$$\n\\begin{align*}\na\n\\end{align*}‸\n$$'],
		['$$\n\\begin{align*}\na‸ \\\\\nb\n\\end{align*}\n$$', '$$\n\\begin{align*}\na<tab>‸ \\\\\nb\n\\end{align*}\n$$'],
	])('in %j leads to %j', (text, expected) => {
		expect(press(text, '⇥')).toBe(expected);
	});

	it.each([
		['$$\nx‸\n$$\nb', '$$\nx\n$$\n‸b'],
		['$$\nx‸\n$$\n\nb', '$$\nx\n$$\n‸\nb'],
		['$$\nx‸\n$$', '$$\nx\n$$\n‸'],
		['$$\nx ‸ \n$$\nb', '$$\nx\n$$\n‸b'],
		['$$\nx  ‸\n$$', '$$\nx\n$$\n‸'],
		// In a callout or a list item.
		['> $$\n> x‸\n> $$', '> $$\n> x\n> $$\n> ‸'],
		['> $$\n> x‸\n> $$\n> b', '> $$\n> x\n> $$\n> ‸b'],
		['> $$\n> x‸\n> $$\n>', '> $$\n> x\n> $$\n> ‸'],
		['> $$\n> x‸\n> $$\n\nb', '> $$\n> x\n> $$\n> ‸\n\nb'],
		['> $$\n> x‸\n> $$\n> > b', '> $$\n> x\n> $$\n> ‸> b'],
		['- $$\n  x‸\n  $$', '- $$\n  x\n  $$\n  ‸'],
		['- $$\n  x‸\n  $$\n  b', '- $$\n  x\n  $$\n  ‸b'],
		['- $$\n  x‸\n  $$\n- b', '- $$\n  x\n  $$\n  ‸\n- b'],
		// The indentation of a line stays, also when the line holds nothing else.
		['- $$\n  ‸\n  $$', '- $$\n  \n  $$\n  ‸'],
		['> - $$\n>   ‸\n>   $$', '> - $$\n>   \n>   $$\n>   ‸'],
		['- $$\n  x  ‸\n  $$', '- $$\n  x\n  $$\n  ‸'],
		// The space of `\\ ` is a part of that command.
		['$$\nx,\\ ‸\n$$', '$$\nx,\\ \n$$\n‸'],
	])('goes below a block formula: %j', (text, expected) => {
		expect(press(text, '⇥')).toBe(expected);
	});

	it('goes on behind the last hole', () => {
		expect(press('‸', 'mkfraca⇥b⇥⇥c')).toBe('$\\frac{a}{b}$c‸');
		expect(press('‸', 'mkhat{x⇥+y⇥')).toBe('$\\hat{x}+y$‸');
	});

	it('stays where the formula does not end', () => {
		expect(press('$$\nx‸', '⇥')).toBe('$$\nx<tab>‸');
	});
});

describe('Shift+Tab', () => {
	it.each([
		['$f(x‸)$', '$f‸(x)$'],
		['$E_{a}=b‸$', '$E_‸{a}=b$'],
		['a $‸x$', 'a ‸$x$'],
		['$$\n‸x\n$$', '‸$$\nx\n$$'],
		['$a+b‸$', '$a+b‸$'],
	])('in %j leads to %j', (text, expected) => {
		expect(press(text, '⇤').replace('<tab>', '')).toBe(expected);
	});

	it('goes to the hole before it first', () => {
		expect(press('$‸$', 'fraca⇥b⇤')).toBe('$\\frac{«a»}{b}$');
	});
});

describe('Backspace', () => {
	it.each([
		['a $‸$ b', 'a ‸ b'],
		['$‸$', '‸'],
		['$x$‸$y$', '$x‸$y$'],
		['`$‸$`', '`‸$`'],
		['$$\n‸\n$$', '$$‸\n$$'],
	])('in %j leads to %j', (text, expected) => {
		expect(press(text, '⌫')).toBe(expected);
	});

	it('takes back a name before it takes the dollars', () => {
		expect(press('‸', 'mk⌫')).toBe('m‸');
		expect(press('‸', 'mkx⌫⌫')).toBe('‸');
	});
});
