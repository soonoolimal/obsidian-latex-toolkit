import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Typist } from './typing';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

/** Types into an empty block formula, or into `text`, and gives the formula. */
function type(keys: string, text = '‸', pause?: number): string {
	return new Typist(`$$\n${text}\n$$`, pause).type(keys).text.slice(3, -3);
}

const ALIGN = '\\begin{align*}\n';
const inAlign = (keys: string, line = '‸'): string =>
	type(keys, `${ALIGN}${line}\n\\end{align*}`).slice(ALIGN.length, -'\n\\end{align*}'.length);
const inMatrix = (keys: string): string =>
	type(keys, '\\begin{bmatrix}\n‸\n\\end{bmatrix}').slice('\\begin{bmatrix}\n'.length, -'\n\\end{bmatrix}'.length);

describe('names', () => {
	it.each([
		['alpha', '\\alpha‸'],
		['partial', '\\partial‸'],
		['sbs', '\\subset‸'],
		['eps', '\\epsilon‸'],
		['exists', '\\exists‸'],
		['cdotsum', '\\cdot\\sum‸'],
		['colon', ':‸'],
		['coloneqq', '\\coloneqq‸'],
		['xinnRR', 'x\\in\\mathbb{R}‸'],
		['alphax', '\\alpha x‸'],
		['xi', '\\xi‸'],
		['x->y', 'x\\rightarrow y‸'],
		['p(x|y)', 'p(x\\mid y)‸'],
		['a||b', 'a\\;\\middle|\\;b‸'],
		['alpha+beta=gamma', '\\alpha+\\beta=\\gamma‸'],
		['x,  y', 'x,\\ y‸'],
		['x,  alpha', 'x,\\ \\alpha‸'],
		['1,...', '1,\\dots‸'],
	])('%s becomes %s', (keys, expected) => {
		expect(type(keys)).toBe(expected);
	});

	it.each([
		['e', 'e‸'],
		['ex', 'ex‸'],
		['exi', 'e\\xi‸'],
		['exis', 'e\\xi s‸'],
		['exist', 'e\\xi st‸'],
	])('may look different on the way: %s', (keys, expected) => {
		expect(type(keys)).toBe(expected);
	});

	it('works in inline formulas', () => {
		expect(new Typist('a $‸$ b').type('xinnRR').text).toBe('a $x\\in\\mathbb{R}‸$ b');
	});

	it.each([
		['text ‸', 'alpha', 'text alpha‸'],
		['$x$‸', 'alpha', '$x$alpha‸'],
		['$\\text{‸}$', 'alpha', '$\\text{alpha‸}$'],
		['$\\begin{‸}$', 'pi', '$\\begin{pi‸}$'],
		['$\\textcolor{‸}{x}$', 'pi', '$\\textcolor{pi‸}{x}$'],
		// MathJax does not read these as formula.
		['$x % ‸$', 'alpha', '$x % alpha‸$'],
		['$x % no‸te$', 'sum', '$x % nosum‸te$'],
		['$\\verb|‸|$', 'alpha', '$\\verb|alpha‸|$'],
	])('does nothing in %s', (text, keys, expected) => {
		expect(new Typist(text).type(keys).text).toBe(expected);
	});

	it.each([
		['x%alpha sum if a', 'x%alpha sum if a‸'],
		['x % check the sum', 'x % check the sum‸'],
		['x%frac', 'x%frac‸'],
		['x%,,', 'x%,,‸'],
		['x%a1', 'x%a1‸'],
		['x%,  b', 'x%,  b‸'],
		['50% of x', '50% of x‸'],
		['x%a\nalpha', 'x%a\n\\alpha‸'],
		// `\%` is the sign, not a comment.
		['x\\%alpha', 'x\\%\\alpha‸'],
	])('keeps what is typed behind a `%%` as it is: %j', (keys, expected) => {
		expect(type(keys)).toBe(expected);
	});

	it('does not put a space in front of `&` in a comment', () => {
		expect(inAlign('%x&y', 'a &= b ‸')).toBe('a &= b %x&y‸');
	});

	it('reads names again once the `%` is gone', () => {
		expect(type('al%⌫pha')).toBe('\\alpha‸');
		expect(type('x%alphaa⌫')).toBe('x%alpha‸');
		expect(type('x%a⌫⌫b1')).toBe('xb_{1}‸');
	});

	it('replaces a selection', () => {
		expect(type('|', 'x‸+‸y')).toBe('x\\mid‸ y');
		expect(type('alpha', 'x‸abc‸y')).toBe('x\\alpha‸ y');
	});

	it('ignores characters that are not on the keyboard', () => {
		expect(type('알pi')).toBe('알\\pi‸');
	});
});

describe('commands typed with a backslash', () => {
	it.each([
		['\\alpha', '\\alpha‸'],
		['\\int', '\\int‸'],
		['\\exists', '\\exists‸'],
		['\\alpha xi', '\\alpha\\xi‸'],
		['\\alpha+xi', '\\alpha+\\xi‸'],
		['x\\,xi', 'x\\,\\xi‸'],
		['\\left|x\\right|', '\\left|x\\right|‸'],
		['x \\alpha', 'x \\alpha‸'],
	])('%s stays', (keys, expected) => {
		expect(type(keys)).toBe(expected);
	});
});

describe('spaces', () => {
	it.each([
		['x alpha', 'x\\alpha‸'],
		['x  alpha', 'x \\alpha‸'],
		['x + alpha', 'x +\\alpha‸'],
		['alpha x', '\\alpha x‸'],
		['alpha alpha', '\\alpha\\alpha‸'],
		['x y', 'x y‸'],
		['x\\qquad', 'x \\qquad‸'],
		['xquad', 'x \\qquad‸'],
		['xqquady', 'x \\qquad y‸'],
	])('%s becomes %s', (keys, expected) => {
		expect(type(keys)).toBe(expected);
	});

	it('keeps the space of `\\ `, which is a part of that command', () => {
		expect(type('x,  )')).toBe('x,\\ )‸');
		expect(type('x,  )>')).toBe('x,\\ )>‸');
		expect(type('x,  +y')).toBe('x,\\ +y‸');
		expect(type('x,  quad')).toBe('x,\\ \\qquad‸');
		expect(type('x,  tag')).toBe('x,\\ \n\\tag{‸}');
		expect(type('x,  ⌫')).toBe('x, ‸');
		expect(type('x,  ↶')).toBe('x,  ‸');
		expect(inAlign('x,  ⏎')).toBe('x,\\ \\\\\n‸');
		expect(inMatrix('x,  ⇥')).toBe('x,\\ & ‸');
	});

	it.each([
		['(quad', '(\\qquad‸)'],
		['[quad', '[\\qquad‸]'],
		['setquad', '\\{\\qquad‸\\}'],
		['lr(quad', '\\left(\\qquad‸\\right)'],
		['pdotquad', '\\langle\\qquad‸\\rangle'],
		['(xquad', '(x \\qquad‸)'],
		['(x)quad', '(x) \\qquad‸'],
	])('no formula stands behind an opening bracket: %s becomes %s', (keys, expected) => {
		expect(type(keys)).toBe(expected);
	});

	it.each([
		['(tab', '(&‸)'],
		['x(teq', 'x(&=‸)'],
		['(\\\\', '(\\\\‸)'],
		['(xtab', '(x &‸)'],
	])('nor in align: %s becomes %s', (keys, expected) => {
		expect(inAlign(keys)).toBe(expected);
	});

	it('gives the space back when the name goes away', () => {
		expect(type('x pi')).toBe('x\\pi‸');
		expect(type('x pin')).toBe('x\\pi n‸');
		expect(type('x pinv')).toBe('x p^{-1}‸');
	});

	it.each([
		['x&=y', 'x &= y‸'],
		['x&=alpha', 'x &= \\alpha‸'],
		['x &= alpha', 'x &= \\alpha‸'],
		['x&leqy', 'x &\\leq y‸'],
		['x&:=y', 'x &:= y‸'],
		['x&coloneqqy', 'x &\\coloneqq y‸'],
		['&=-x', '&= -x‸'],
		['x\\\\', 'x \\\\‸'],
		['x=alpha', 'x=\\alpha‸'],
	])('in align, %s becomes %s', (keys, expected) => {
		expect(inAlign(keys)).toBe(expected);
	});

	it.each([
		['a&b', 'a & b‸'],
		['1&-1', '1 & -1‸'],
		['a & alpha', 'a & \\alpha‸'],
	])('in a matrix, %s becomes %s', (keys, expected) => {
		expect(inMatrix(keys)).toBe(expected);
	});

	it('does not touch what was there before', () => {
		expect(inAlign('+z', 'x&=y‸')).toBe('x&=y+z‸');
	});

	it('keeps the marks of a callout', () => {
		const text = '> $$\n> ‸\n> $$';
		expect(new Typist(text).type('alpha').text).toBe('> $$\n> \\alpha‸\n> $$');
		expect(new Typist(text).type('x alpha').text).toBe('> $$\n> x\\alpha‸\n> $$');
	});

	it('keeps the indentation of a list', () => {
		expect(new Typist('- a\n  $$\n  ‸\n  $$').type('alpha').text).toBe('- a\n  $$\n  \\alpha‸\n  $$');
	});

	it('keeps a command apart from the letter after the cursor', () => {
		expect(type('alpha', '‸x')).toBe('\\alpha‸ x');
		expect(type('alphay', '‸x')).toBe('\\alpha y‸x');
		expect(type('alpha', '‸+x')).toBe('\\alpha‸+x');
		expect(type('alpha⌫', '‸x')).toBe('alph‸x');
	});
});

describe('coming back to letters', () => {
	it.each([
		['alph‸', 'a', '\\alpha‸'],
		['\\xi‸', 'i', '\\xi i‸'],
		['\\alph‸', 'a', '\\alpha‸'],
		['\\‸', 'pi', '\\pi‸'],
		['\\left‸', '|', '\\left|‸'],
		['xi‸', 'j', 'xij‸'],
		['xi‸', 'nn', 'x\\in‸'],
		['e\\xi st‸', 's', 'e\\xi sts‸'],
	])('%s and %s give %s', (text, keys, expected) => {
		expect(type(keys, text)).toBe(expected);
	});

	it('forgets the letters once the cursor moves', () => {
		expect(type('exist←→s')).toBe('e\\xi sts‸');
	});

	it('leaves a command alone while its name is edited in the middle', () => {
		expect(type('n', '\\rightarro‸w')).toBe('\\rightarron‸w');
		expect(type('n⌫', '\\rightarro‸w')).toBe('\\rightarro‸w');
		expect(type('xi', '\\al‸pha')).toBe('\\alxi‸pha');
		expect(type('_', '\\al‸pha')).toBe('\\al_‸pha');
		expect(type('alpha←←xi')).toBe('\\alpxi‸ha');
		// Behind a row break, the letters are no name of a command.
		expect(type('xi', 'x \\\\a‸y')).toBe('x \\\\a\\xi‸ y');
	});
});

describe('Backspace', () => {
	it.each([
		['alpha⌫', 'alph‸'],
		['alpha⌫a', '\\alpha‸'],
		['alpha⌫⌫', 'alp‸'],
		['exists⌫', 'e\\xi st‸'],
		['alphax⌫', '\\alpha‸'],
		['alpha+⌫⌫', 'alph‸'],
		['x alpha⌫', 'x alph‸'],
		['x|⌫', 'x‸'],
		['x |⌫', 'x ‸'],
		['alpha⌫⌫⌫⌫⌫', '‸'],
		['x,  ⌫', 'x, ‸'],
		['alpha ⌫⌫', '\\alph‸'],
	])('%s gives %s', (keys, expected) => {
		expect(type(keys)).toBe(expected);
	});

	it('erases one character after the cursor has moved', () => {
		expect(type('alpha←→⌫')).toBe('\\alph‸');
	});
});

describe('undo', () => {
	it.each([
		['xi↶', 'xi‸'],
		['xi↶j', 'xij‸'],
		['alpha↶', 'alpha‸'],
		['alpha↶↶', '‸'],
		['exists↶', 'exists‸'],
		['exists↶↶', '‸'],
		['xij↶', 'xij‸'],
		['x alpha↶', 'x alpha‸'],
		['xinnRR↶', 'x\\in RR‸'],
		['x,  ↶', 'x,  ‸'],
		['alpha+pi↶', '\\alpha+pi‸'],
	])('%s gives %s', (keys, expected) => {
		expect(type(keys)).toBe(expected);
	});

	it.each([
		['exists↶', 'exists‸'],
		['exists↶↶', 'ex‸'],
		['exists↶↶↶', 'e‸'],
		['alpha+beta↶↶', '\\alpha+bet‸'],
		['alpha+↶', '\\alpha‸'],
		['alpha+↶↶', 'alph‸'],
	])('never stops at a half-read name, even after slow typing: %s gives %s', (keys, expected) => {
		expect(type(keys, '‸', 1000)).toBe(expected);
	});

	it('undoes an erased letter first', () => {
		expect(type('alphax⌫↶', '‸', 1000)).toBe('\\alpha x‸');
	});

	it('does not reach an older change', () => {
		const typist = new Typist('$$\na\n‸\n$$', 1000).type('|');
		expect(typist.type('↶').text).toBe('$$\na\n|‸\n$$');
		expect(typist.type('↶').text).toBe('$$\na\n‸\n$$');
	});
});
