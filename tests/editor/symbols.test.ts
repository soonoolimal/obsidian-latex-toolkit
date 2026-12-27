import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Typist } from './typing';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

/** Types into an empty block formula, or into `text`. `⇥` is Tab. */
function type(keys: string, text = '‸', pause?: number): string {
	return new Typist(`$$\n${text}\n$$`, pause).type(keys).text.slice(3, -3);
}

describe('digits', () => {
	it.each([
		['x1', 'x_{1}‸'],
		['alpha1', '\\alpha_{1}‸'],
		['ax1', 'ax_{1}‸'],
		['bfx1', '\\mathbf{x}_{1}‸'],
		['hatx1', '\\hat{x}_{1}‸'],
		['RR1', '\\mathbb{R}_{1}‸'],
		["x'1", "x'_{1}‸"],
		["hatx'1", "\\hat{x}'_{1}‸"],
		['x12', 'x_{1}2‸'],
		['x_12', 'x_{12‸}'],
		['x_i1', 'x_{i_{1}‸}'],
		['2x1+1', '2x_{1}+1‸'],
		['x1y2', 'x_{1}y_{2}‸'],
		['fracx1⇥y1', '\\frac{x_{1}}{y_{1}‸}'],
	])('%s becomes %s', (keys, expected) => expect(type(keys)).toBe(expected));

	it.each(['21', '1', 'x+1', 'x=1', 'x 1', '(x)1', '3.14'])('%s stays', (keys) => expect(type(keys)).toBe(`${keys}‸`));

	it.each([
		['log2', '\\log2‸'],
		['nabla1', '\\nabla1‸'],
		['x_i⇥1', 'x_{i}1‸'],
		['x^2⇥1', 'x^{2}1‸'],
		['sqrt2', '\\sqrt{2‸}'],
		['fraca⇥b⇥1', '\\frac{a}{b}1‸'],
	])('leaves the digit alone in %s', (keys, expected) => expect(type(keys)).toBe(expected));

	it('goes to a letter that was there before', () => {
		expect(type('1', 'x‸+y')).toBe('x_{1}‸+y');
		expect(type('2', 'x1‸')).toBe('x12‸');
		expect(new Typist('$\\text{x‸}$').type('1').text).toBe('$\\text{x1‸}$');
	});
});

describe('scripts', () => {
	it.each([
		['xii', 'x_{i}‸'],
		['alphatt', '\\alpha_{t}‸'],
		['x ii', 'x_{i}‸'],
		['yiii', 'y_{i}i‸'],
		['xiii', '\\xi_{i}‸'],
		['(x)ii', '(x)_{i}‸'],
		['logii', '\\log_{i}‸'],
		['sumii', '\\sum_{i}‸'],
		['nablaii', '\\nabla_{i}‸'],
		['fraca⇥b⇥ii', '\\frac{a}{b}_{i}‸'],
		['Ainv', 'A^{-1}‸'],
		['xinv', 'x^{-1}‸'],
		['Atop', 'A^{\\top}‸'],
		['(AB)top', '(AB)^{\\top}‸'],
		['2inv', '2^{-1}‸'],
		['pistar', '\\pi^{*}‸'],
		['x**', 'x^{*}‸'],
		['finv(x)', 'f^{-1}(x)‸'],
		['xiitop', 'x_{i}^{\\top}‸'],
		["x'iitop", "x'^{\\top}_{i}‸"],
	])('%s becomes %s', (keys, expected) => expect(type(keys)).toBe(expected));

	it.each(['ii', '=ii', 'x+tt', '(ii', '=top'])('stay letters without a symbol: %s', (keys) => {
		expect(type(keys).replace(/[‸)]/g, '')).toBe(keys);
	});

	it.each([
		['x_ii', 'x_{ii‸}'],
		['x_iii', 'x_{iii‸}'],
		['x_yii', 'x_{y_{i}‸}'],
		['A^top', 'A^{\\top‸}'],
		['A^inv', 'A^{-1‸}'],
		['x_itop', 'x_{i^{\\top}‸}'],
		['maxii', '\\max_{ii‸}'],
	])('are not doubled inside a new script: %s becomes %s', (keys, expected) => expect(type(keys)).toBe(expected));

	it.each([
		['xiitt', 'x_{it}‸'],
		['x1ii', 'x_{1i}‸'],
		['xiittkk', 'x_{itk}‸'],
		['wstartop', 'w^{*\\top}‸'],
		['xiitoptt', 'x_{it}^{\\top}‸'],
		['x_alpha⇥tt', 'x_{\\alpha t}‸'],
		['x1_2', 'x_{12‸}'],
		['x1_2⇥+y', 'x_{12}+y‸'],
		['xii_alpha', 'x_{i\\alpha‸}'],
		['x_alpha⇥_t', 'x_{\\alpha t‸}'],
		['xiitop_j', 'x_{ij‸}^{\\top}'],
		['xiitop_j⇥y', 'x_{ij}^{\\top}y‸'],
		['fracxii⇥ytttop⇥', '\\frac{x_{i}}{y_{t}^{\\top}}‸'],
	])('join a script that is there: %s becomes %s', (keys, expected) => expect(type(keys)).toBe(expected));

	it('join a script that was in the note before', () => {
		expect(type('tt', 'x_{i}‸+y')).toBe('x_{it}‸+y');
		expect(type('tt', 'x_i‸+y')).toBe('x_{it}‸+y');
		expect(type('top', 'x_{i}‸')).toBe('x_{i}^{\\top}‸');
		expect(type('tt', '\\alpha_{\\beta}^{2} ‸')).toBe('\\alpha_{\\beta t}^{2}‸');
		expect(type('_t', 'x_{i}‸+y')).toBe('x_{it‸}+y');
	});

	it('do not reach out of a template', () => {
		expect(type('gradii')).toBe('\\nabla_{}ii‸()');
		expect(type('gradiitt')).toBe('\\nabla_{}ii_{t}‸()');
	});

	it('belong to matrices too', () => {
		const matrix = '\\begin{bmatrix}\na & b\n\\end{bmatrix}';
		expect(type('top', `${matrix}‸`)).toBe(`${matrix}^{\\top}‸`);
	});
});

describe('accents and fonts', () => {
	it.each([
		['hatx', '\\hat{x}‸'],
		['hatxy', '\\hat{x}y‸'],
		['hatx_i', '\\hat{x}_{i‸}'],
		['hatxii', '\\hat{x}_{i}‸'],
		['hatalpha', '\\hat{\\alpha}‸'],
		['hatbfx', '\\hat{\\mathbf{x}}‸'],
		['hatcalL', '\\hat{\\mathcal{L}}‸'],
		['hatgradJ', '\\hat{\\nabla}_{}J‸()'],
		['hatEEx', '\\hat{\\mathbb{E}}[x‸]'],
		['hatRR', '\\hat{\\mathbb{R}}‸'],
		['hatinf', '\\hat{\\infty}‸'],
		['hat{xy', '\\hat{xy‸}'],
		['hatbf{xy', '\\hat{\\mathbf{xy‸}}'],
		['bfx', '\\mathbf{x}‸'],
		['bfxy', '\\mathbf{x}y‸'],
		['bf1', '\\mathbf{1}‸'],
		['bfalpha', '\\boldsymbol{\\alpha}‸'],
		['bfell', '\\boldsymbol{\\ell}‸'],
		['bfcalL', '\\boldsymbol{\\mathcal{L}}‸'],
		['bfhatx', '\\mathbf{\\hat{x}}‸'],
		['calL', '\\mathcal{L}‸'],
		['rm{KL', '\\mathrm{KL‸}'],
		['tildex', '\\tilde{x}‸'],
		['vecbfx', '\\vec{\\mathbf{x}}‸'],
		['x barx', 'x\\bar{x}‸'],
		['alphahatx', '\\alpha\\hat{x}‸'],
	])('%s becomes %s', (keys, expected) => expect(type(keys)).toBe(expected));

	it.each([
		['hat', '\\hat{‸}'],
		['hatbf', '\\hat{\\mathbf{‸}}'],
		['bf', '\\mathbf{‸}'],
		['bfcal', '\\boldsymbol{\\mathcal{‸}}'],
		['x bar', 'x\\bar{‸}'],
		['hat+x', '\\hat{+x‸}'],
		['hat(x', '\\hat{(x‸)}'],
		['hatlog', '\\hat{\\log‸}'],
		['hatfracx⇥y', '\\hat{\\frac{x}{y‸}}'],
		['hat+x⇥y', '\\hat{+x}y‸'],
		['hatbf⇥', '\\hat{\\mathbf{}}‸'],
		['x_hat', 'x_{\\hat{‸}}'],
		['x_hatyi', 'x_{\\hat{y}i‸}'],
	])('are open until a symbol follows: %s', (keys, expected) => expect(type(keys)).toBe(expected));

	it.each([
		['fddx', 'f\\,dx‸'],
		['f ddx', 'f\\,dx‸'],
		['ddtheta', '\\,d\\theta‸'],
		['ddbfx', '\\,d\\mathbf{x}‸'],
		['ddhatx', '\\,d\\hat{x}‸'],
		['x_odd', 'x_{odd‸}'],
		['x_odd⇥+1', 'x_{odd}+1‸'],
		['dd1', 'dd_{1}‸'],
		['ddhat', '\\,d\\hat{‸}'],
		['hatddx', '\\hat{\\,dx‸}'],
	])('dd: %s becomes %s', (keys, expected) => expect(type(keys)).toBe(expected));
});

describe('Backspace and undo', () => {
	it.each([
		['x1⌫', 'x‸'],
		['x1⌫2', 'x_{2}‸'],
		['xii⌫', '\\xi‸'],
		['xiitt⌫', 'x_{i}t‸'],
		['hatx⌫', '\\hat{‸}'],
		['hat⌫', 'ha‸'],
		['hatalpha⌫', '\\hat{a}lph‸'],
		['hatbfx⌫', '\\hat{\\mathbf{‸}}'],
	])('%s gives %s', (keys, expected) => expect(type(keys)).toBe(expected));

	it.each([
		['x1↶', 'x1‸'],
		['x1↶2', 'x12‸'],
		['yii↶', 'yii‸'],
		['yiitt↶', 'y_{i}tt‸'],
		['hatx↶', 'hatx‸'],
		['hatbfx↶', 'hatbfx‸'],
		['hatbf↶', 'hatbf‸'],
		['hatgrad↶', 'hatgrad‸'],
		['Ainv↶', 'Ainv‸'],
		['x1_↶', 'x_{1}_‸'],
		['hatx↶y', 'hatxy‸'],
	])('%s gives %s', (keys, expected) => expect(type(keys)).toBe(expected));

	it('undoes a symbol and its font one after the other', () => {
		expect(type('bfalpha↶↶', '‸', 1000)).toBe('\\mathbf{‸}');
		expect(type('hatbfx↶↶↶', '‸', 1000)).toBe('\\hat{‸}');
	});
});
