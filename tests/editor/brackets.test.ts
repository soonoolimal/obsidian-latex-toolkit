import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Typist } from './typing';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

/** Types into an empty block formula. `⇥` is Tab, `⌫` Backspace, `↶` Ctrl+Z. */
function type(keys: string): string {
	return new Typist('$$\n‸\n$$').type(keys).text.slice(3, -3);
}

describe('brackets around tall commands', () => {
	it.each([
		['(frac', '\\left(\\frac{‸}{}\\right)'],
		['(fraca⇥b⇥)c', '\\left(\\frac{a}{b}\\right)c‸'],
		['p(x|frac', 'p\\left(x\\;\\middle|\\;\\frac{‸}{}\\right)'],
		['EE(frac', '\\mathbb{E}\\left[\\left(\\frac{‸}{}\\right)\\right]'],
		['(sum⇥⇥⇥⇥x', '\\left(\\sum_{i=1}^{N}x‸\\right)'],
		['lr(fraca⇥b⇥|y', '\\left(\\frac{a}{b}\\;\\middle|\\;y‸\\right)'],
		['lr(x|y', '\\left(x\\mid y‸\\right)'],
		['(a)(frac', '(a)\\left(\\frac{‸}{}\\right)'],
	])('%s becomes %s', (keys, expected) => {
		expect(type(keys)).toBe(expected);
	});

	it('go back when the command does', () => {
		expect(type('(a|frac⌫')).toBe('(a\\mid fra‸)');
		expect(type('(a|frac⌫c')).toBe('\\left(a\\;\\middle|\\;\\frac{‸}{}\\right)');
		expect(type('(frac↶')).toBe('(frac‸)');
	});

	it('change around the cursor in a formula that is there already', () => {
		const typeIn = (formula: string, keys: string): string => new Typist(`$${formula}$`).type(keys).text.slice(1, -1);
		expect(typeIn('(x\\mid y‸ z)', 'frac')).toBe('\\left(x\\;\\middle|\\;y\\frac{‸}{} z\\right)');
		expect(typeIn('(x\\mid y‸ z)', 'frac⌫')).toBe('(x\\mid yfra‸ z)');
		expect(typeIn('(x\\mid y‸ z)', 'frac⌫⌫⌫⌫')).toBe('(x\\mid y‸ z)');
		expect(typeIn('(x\\mid‸ y)', 'afrac')).toBe('\\left(x\\;\\middle|\\;a\\frac{‸}{} y\\right)');
		expect(typeIn('(\\frac{a}{b}‸)', '+c')).toBe('(\\frac{a}{b}+c‸)');
	});

	it('follow a sign as well as a letter', () => {
		// `\left...\right` cannot reach over a `&`.
		expect(type('(sum&')).toBe('(\\sum&‸)');
		expect(type('(sum&⌫')).toBe('\\left(\\sum‸\\right)');
		expect(type('(sum|x&')).toBe('(\\sum\\mid x&‸)');
		expect(type('(sum|x&⌫')).toBe('\\left(\\sum\\;\\middle|\\;x‸\\right)');
		expect(type('indicprod&')).toBe('\\boldsymbol{1}[\\prod&‸]');
		expect(type('indicprod&1⌫')).toBe('\\boldsymbol{1}[\\prod&‸]');
		expect(type('(sum+')).toBe('\\left(\\sum+‸\\right)');
	});

	it('follow a closing bracket that is typed by hand', () => {
		const typeIn = (formula: string, keys: string): string => new Typist(`$${formula}$`).type(keys).text.slice(1, -1);
		expect(typeIn('(‸', 'sum')).toBe('(\\sum‸');
		expect(typeIn('(‸', 'sum)')).toBe('\\left(\\sum\\right)‸');
		expect(typeIn('(‸', 'sum)⌫')).toBe('(\\sum‸');
		expect(typeIn('(‸', 'sum)x⌫')).toBe('\\left(\\sum\\right)‸');
		expect(typeIn('(\\sum x‸', ')')).toBe('(\\sum x)‸');
	});

	it('start a row with a bracket, which is not the gap of the row above', () => {
		const inAlign = (rows: string, keys: string): string =>
			new Typist(`$$\n\\begin{align*}\n${rows}\n\\end{align*}\n$$`).type(keys).text.slice(18, -16);
		expect(inAlign('x \\\\\n‸', '[frac')).toBe('x \\\\\n\\left[\\frac{‸}{}\\right]');
		expect(inAlign('x \\\\ ‸', '[frac')).toBe('x \\\\ \\left[\\frac{‸}{}\\right]');
	});

	it('are undone together with the command', () => {
		const typist = new Typist('$(x ‸ y)$').type('frac');
		expect(typist.text).toBe('$\\left(x\\frac{‸}{} y\\right)$');
		expect(typist.type('↶↶').text).toBe('$(x ‸ y)$');
	});

	it('keep the holes of the templates around them', () => {
		expect(type('frac(sumx)⇥y')).toBe('\\frac{\\left(\\sum x\\right)}{y‸}');
		expect(type('grad(frac⇥⇥⇥⇥z')).toBe('\\nabla_{z‸}\\left(\\frac{}{}\\right)(z‸)');
	});
});

describe('typing a closing bracket', () => {
	it.each([
		['lr(x)y', '\\left(x\\right)y‸'],
		['lr{x}y', '\\left\\{x\\right\\}y‸'],
		['setx}y', '\\{x\\}y‸'],
		['set{x}y}z', '\\{{x}y\\}z‸'],
	])('goes over a bracket with a command: %s gives %s', (keys, expected) => {
		expect(type(keys)).toBe(expected);
	});

	it('does not leave another kind of bracket', () => {
		expect(type('lr(x]')).toBe('\\left(x]‸\\right)');
		expect(type('set{x)')).toBe('\\{{x)‸}\\}');
	});
});

describe('a brace in brackets', () => {
	/** Selects `x` and presses keys. */
	function wrap(formula: string, keys: string): string {
		return new Typist(`$$\n${formula}‸\n$$`).select('x').type(keys).text.slice(3, -3);
	}

	it('gives them a fixed size', () => {
		expect(wrap('\\left(x+\\int y\\right)', 'U1⇥z')).toBe('\\bigg(\\underbrace{x}_{1}z‸+\\int y\\bigg)');
		expect(wrap('\\left(x+y\\right)', 'O')).toBe('(\\overbrace{x}^{‸}+y)');
	});

	it('is undone in one step', () => {
		expect(wrap('\\left(x+\\int y\\right)', 'U↶')).toBe('\\left(«x»+\\int y\\right)');
	});

	it('does not concern other keys', () => {
		expect(wrap('\\left(x+\\int y\\right)', 'C')).toBe('\\left(\\cancel{x}‸+\\int y\\right)');
	});
});
