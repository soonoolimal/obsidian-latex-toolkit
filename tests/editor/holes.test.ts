import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Typist } from './typing';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

/** Types into an empty block formula, or into `text`. `⇥` is Tab, `⇤` Shift+Tab. */
function type(keys: string, text = '‸', pause?: number): string {
	return new Typist(`$$\n${text}\n$$`, pause).type(keys).text.slice(3, -3);
}

describe('templates', () => {
	it.each([
		['frac', '\\frac{‸}{}'],
		['div', '\\frac{‸}{}'],
		['fracx', '\\frac{x‸}{}'],
		['fracalpha', '\\frac{\\alpha‸}{}'],
		['fracsqrtx', '\\frac{\\sqrt{x‸}}{}'],
		['xfrac', 'x\\frac{‸}{}'],
		['alphasqrtx', '\\alpha\\sqrt{x‸}'],
		['max', '\\max_{‸}'],
		['EEx', '\\mathbb{E}[x‸]'],
		['kldp', 'D_{\\mathrm{KL}}\\left[p‸\\;\\middle\\|\\;\\right]'],
		['pdotx', '\\langle x‸\\rangle'],
		['gradJ', '\\nabla_{}J‸()'],
		['color', '\\textcolor{«gray»}{}'],
		['text"', '\\text{"‸}'],
		['"', '\\text{‸}'],
	])('%s becomes %s', (keys, expected) => {
		expect(type(keys)).toBe(expected);
	});

	it.each([
		['x_i', 'x_{i‸}'],
		['x^2', 'x^{2‸}'],
		['x,,i', 'x_{i‸}'],
		['x--2', 'x^{2‸}'],
		['x_alpha', 'x_{\\alpha‸}'],
		['x_i⇥^2', 'x_{i}^{2‸}'],
	])('scripts: %s becomes %s', (keys, expected) => {
		expect(type(keys)).toBe(expected);
	});

	it.each([
		['set', '\\{‸\\}'],
		['setm', '\\{m‸\\}'],
		['setmin', '\\{\\min_{‸}\\}'],
		['setminus', '\\setminus‸'],
		['setx', '\\{x‸\\}'],
		['varphi', '\\varphi‸'],
		['varx', '\\operatorname{Var}[x‸]'],
		['emptyset', '\\emptyset‸'],
		['subset', '\\subset‸'],
	])('withdraws when the name goes on: %s', (keys, expected) => {
		expect(type(keys)).toBe(expected);
	});

	it('uses the inline result in inline formulas', () => {
		expect(type('amax')).toBe('\\operatorname*{argmax}_{‸}');
		expect(new Typist('$‸$').type('amax').text).toBe('$\\operatorname{argmax}_{‸}$');
	});

	it.each([
		['x (', 'x (‸)'],
		['x frac', 'x\\frac{‸}{}'],
		['x _', 'x _{‸}'],
	])('spaces: %s becomes %s', (keys, expected) => {
		expect(type(keys)).toBe(expected);
	});

	it('leaves names alone where they are not math', () => {
		expect(type('"alpha')).toBe('\\text{alpha‸}');
		expect(type('colorred⇥alpha')).toBe('\\textcolor{red}{\\alpha‸}');
		expect(type('\\begin{align*}')).toBe('\\begin{align*}‸');
	});

	it('works with commands typed by hand', () => {
		expect(type('\\frac{x}{y}')).toBe('\\frac{x}{y}‸');
		expect(type('\\left(x\\right)')).toBe('\\left(x\\right)‸');
	});
});

describe('Tab', () => {
	it.each([
		['fracx⇥y', '\\frac{x}{y‸}'],
		['fracx⇥y⇥z', '\\frac{x}{y}z‸'],
		['frac⇥⇥', '\\frac{}{}‸'],
		['fracalpha⇥beta⇥', '\\frac{\\alpha}{\\beta}‸'],
		['fracsqrtx⇥', '\\frac{\\sqrt{x}‸}{}'],
		['fracsqrtx⇥⇥y⇥', '\\frac{\\sqrt{x}}{y}‸'],
		['fracsqrtx⇥+1⇥y', '\\frac{\\sqrt{x}+1}{y‸}'],
		['frac⇥sqrtx⇥⇥', '\\frac{}{\\sqrt{x}}‸'],
		['fracfraca⇥b⇥⇥c', '\\frac{\\frac{a}{b}}{c‸}'],
		['over=⇥(a)⇥x', '\\overset{(a)}{=}x‸'],
		['(x⇥y', '(x)y‸'],
		['EEx⇥', '\\mathbb{E}[x]‸'],
		['fintf(x)⇥', '\\int_{-\\infty}^{\\infty}f(x)\\,d«x»'],
		['dint0⇥1⇥f⇥y', '\\int_{0}^{1}f\\,dy‸'],
		['fintf⇥⇥', '\\int_{-\\infty}^{\\infty}f\\,dx‸'],
	])('%s gives %s', (keys, expected) => {
		expect(type(keys)).toBe(expected);
	});

	it.each([
		['fracx⇥y⇤', '\\frac{«x»}{y}'],
		['fracx⇥⇤z', '\\frac{z‸}{}'],
	])('goes back with Shift+Tab: %s gives %s', (keys, expected) => {
		expect(type(keys)).toBe(expected);
	});

	it('fills in equal holes together', () => {
		expect(type('gradJ⇥')).toBe('\\nabla_{‸}J(‸)');
		expect(type('gradJ⇥theta')).toBe('\\nabla_{\\theta‸}J(\\theta‸)');
		expect(type('gradJ⇥theta⌫')).toBe('\\nabla_{thet‸}J(thet‸)');
		expect(type('gradJ⇥x_i⇥⇥')).toBe('\\nabla_{x_{i}}J(x_{i})‸');
		expect(type('gradJ⇥pi↶')).toBe('\\nabla_{pi‸}J(pi‸)');
	});

	it.each([
		['sum⇥', '\\sum_{«i»=1}^{N}'],
		['sum⇥n⇥0⇥K⇥x', '\\sum_{n=0}^{K}x‸'],
		['cup⇥', '\\bigcup_{«i»=1}^{N}'],
		['int⇥f⇥t', '\\int f\\,dt‸'],
		['int⇥f⇥⇥+1', '\\int f\\,dx+1‸'],
		['iint⇥⇥', '\\iint\\,d«x»\\,dy'],
		['lim⇥⇥⇥x', '\\lim_{n\\to\\infty}x‸'],
		['exp⇥x⇥y⇥', '\\mathbb{E}_{x}[y]‸'],
		['fracsum⇥⇥⇥⇥x⇥y', '\\frac{\\sum_{i=1}^{N}x}{y‸}'],
		['(sum⇥⇥⇥⇥x⇥y', '\\left(\\sum_{i=1}^{N}x\\right)y‸'],
		['exp(x', '\\exp(x‸)'],
	])('opens the limits of a name: %s gives %s', (keys, expected) => {
		expect(type(keys)).toBe(expected);
	});

	it('opens the limits of a command that was there before', () => {
		expect(type('⇥', '\\sum‸x')).toBe('\\sum_{«i»=1}^{N}x');
	});

	it('leaves a command that has its limits', () => {
		expect(type('⇥', '\\sum‸_{i}^{n}x')).toBe('\\sum_{i}‸^{n}x');
		expect(type('sum⇥', '‸^{n}x')).toBe('\\sum^{n}‸x');
	});

	it('does what it always does when there is nothing to visit', () => {
		const inFrontOfY = (keys: string): string => new Typist('$$\n‸ y\n$$').type(keys).text.slice(3, -3);
		expect(inFrontOfY('x⇥')).toBe('x<tab>‸ y');
		expect(inFrontOfY('frac⇥⇥⇥')).toBe('\\frac{}{}<tab>‸ y');
	});

	it('forgets the holes when the cursor leaves the template', () => {
		expect(type('fracx←←⇥')).toBe('\\frac{x}‸{}');
		expect(type('fracxy←⇥')).toBe('\\frac{xy}{‸}');
	});

	it('forgets the holes when the text around them is replaced', () => {
		const typist = new Typist('$$\n‸\n$$').type('fracx');
		typist.apply({ changes: { from: 0, to: 16, insert: '$$\n y\n$$' }, selection: { anchor: 3 } });
		expect(typist.type('x⇥').text).toBe('$$\nx<tab>‸ y\n$$');
	});
});

describe('closing brackets', () => {
	it.each([
		['f(x)', 'f(x)‸'],
		['f((x))+1', 'f((x))+1‸'],
		['[0,1]', '[0,1]‸'],
		['f(alpha)beta', 'f(\\alpha)\\beta‸'],
	])('%s gives %s', (keys, expected) => {
		expect(type(keys)).toBe(expected);
	});

	it('inserts a bracket that does not close anything', () => {
		expect(type(')', '‸)')).toBe(')‸)');
		expect(type('[0,1)')).toBe('[0,1)‸]');
	});

	it('leaves brackets around a selection to the editor', () => {
		expect(type('(', 'a‸b‸c')).toBe('a(‸c');
	});
});

describe('Backspace in templates', () => {
	it.each([
		['frac⌫', 'fra‸'],
		['frac⌫c', '\\frac{‸}{}'],
		['fracx⌫', '\\frac{‸}{}'],
		['x_⌫', 'x‸'],
		['x_i⌫⌫', 'x‸'],
		['f(⌫', 'f‸'],
		['color⌫', 'colo‸'],
		['fracsqrt⌫', '\\frac{sqr‸}{}'],
		['fracx⇥sqrt⌫t2⇥⇥', '\\frac{x}{\\sqrt{2}}‸'],
	])('%s gives %s', (keys, expected) => {
		expect(type(keys)).toBe(expected);
	});
});

describe('undo in templates', () => {
	it.each([
		['frac↶', 'frac‸'],
		['fracsqrt↶', '\\frac{sqrt‸}{}'],
		['x_↶i', 'x_i‸'],
		['setminus↶', 'setminus‸'],
		['setm↶', 'setm‸'],
		['(↶', '(‸'],
	])('gives the letters back: %s gives %s', (keys, expected) => {
		expect(type(keys)).toBe(expected);
	});

	it.each([
		['fracab↶', '\\frac{a‸}{}'],
		['fracab↶↶', '\\frac{‸}{}'],
		['sum⇥↶', '\\sum‸'],
		['fracx⇥y↶', '\\frac{x}{‸}'],
		['setminus↶↶', 'se‸'],
	])('takes back what was typed into a hole: %s gives %s', (keys, expected) => {
		expect(type(keys, '‸', 1000)).toBe(expected);
	});

	it('brings the holes back', () => {
		expect(type('fracsum⇥↶⇥', '‸', 1000)).toBe('\\frac{\\sum_{«i»=1}^{N}}{}');
		expect(type('fracsum⇥↶+⇥y', '‸', 1000)).toBe('\\frac{\\sum+}{y‸}');
	});
});
