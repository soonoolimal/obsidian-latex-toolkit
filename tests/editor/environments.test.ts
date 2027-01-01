import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildTables } from '../../src/core/snippets/table';
import { data, leadingSymbols, noteWords } from '../snippets';
import { Typist } from './typing';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

/** Types into an empty block formula. `⇥` is Tab, `⏎` Shift+Enter, `⌫` Backspace, `↶` Ctrl+Z. */
function type(keys: string): string {
	return new Typist('$$\n‸\n$$').type(keys).text.slice(3, -3);
}

/** Types into an environment of a block formula. `rows` holds the cursor. */
function typeIn(environment: string, rows: string, keys: string): string {
	const [begin, end] = [`$$\n\\begin{${environment}}\n`, `\n\\end{${environment}}\n$$`];
	return new Typist(begin + rows + end).type(keys).text.slice(begin.length, -end.length);
}

describe('environments', () => {
	it.each([
		['ali', '\\begin{align*}\n‸\n\\end{align*}'],
		['gather', '\\begin{gather*}\n‸\n\\end{gather*}'],
		['f(x)=case', 'f(x)=\\begin{cases}\n‸\n\\end{cases}'],
		['mat', '\\begin{bmatrix}\n‸\n\\end{bmatrix}'],
		['arrayc⇥1', '\\begin{array}{cc}\n1‸\n\\end{array}'],
		['mat⌫', 'ma‸'],
		['mat↶', 'mat‸'],
	])('%s becomes %s', (keys, expected) => {
		expect(type(keys)).toBe(expected);
	});

	it('writes the name of env at both ends', () => {
		expect(type('env')).toBe('\\begin{‸}\n\n\\end{‸}');
		expect(type('envcases⇥x')).toBe('\\begin{cases}\nx‸\n\\end{cases}');
		expect(type('env⌫')).toBe('en‸');
		expect(type('env↶')).toBe('env‸');
	});

	it.each([
		['alixteqy', 'x &= y‸'],
		['alix teq -y', 'x &= -y‸'],
		['alixtaby', 'x &y‸'],
		['alixteqcase', 'x &= \\begin{cases}\n‸\n\\end{cases}'],
		['alixnotag', 'x\n\\notag‸'],
		['alixtag1', 'x\n\\tag{1‸}'],
	])('knows the environment that was opened by the same letters: %s', (keys, expected) => {
		expect(type(keys)).toBe(`\\begin{align*}\n${expected}\n\\end{align*}`);
	});

	it('stays in the callout or the list item', () => {
		expect(new Typist('> $$\n> ‸\n> $$').type('alix⏎y⇥').text).toBe(
			'> $$\n> \\begin{align*}\n> x \\\\\n> y\n> \\end{align*}‸\n> $$',
		);
		expect(new Typist('- $$\n  ‸\n  $$').type('mat1⏎2').text).toBe(
			'- $$\n  \\begin{bmatrix}\n  1 \\\\\n  2‸\n  \\end{bmatrix}\n  $$',
		);
		expect(new Typist('- $$‸$$').type('case').text).toBe('- $$\\begin{cases}\n  ‸\n  \\end{cases}$$');
		expect(new Typist('$$\n- x + ‸\n$$').type('case').text).toBe('$$\n- x +\\begin{cases}\n‸\n\\end{cases}\n$$');
	});
});

describe('tags', () => {
	it.each([
		['xtag', 'x\n\\tag{‸}'],
		['x tag', 'x\n\\tag{‸}'],
		['tag', '\\tag{‸}'],
		['xnotag', 'x\n\\notag‸'],
		['notag', '\\notag‸'],
		['xtag1.1⇥', 'x\n\\tag{1.1}‸'],
		['xtag⌫', 'xta‸'],
		['xtag↶', 'xtag‸'],
	])('%s stands on a line of its own: %s', (keys, expected) => {
		expect(type(keys)).toBe(expected);
	});

	it.each([
		['a &= b‸', 'tag', 'a &= b\n\\tag{‸}'],
		['a &= b\n‸', 'tag', 'a &= b\n\\tag{‸}'],
		['a &= b‸ \\\\\nc &= d', 'tag', 'a &= b\n\\tag{‸} \\\\\nc &= d'],
		['a &= b‸', 'tag1.1⇥⏎c', 'a &= b\n\\tag{1.1} \\\\\nc‸'],
		['a &= b‸', ' notag⏎c', 'a &= b\n\\notag \\\\\nc‸'],
	])('in a row, %s and %s give %s', (rows, keys, expected) => {
		expect(typeIn('align*', rows, keys)).toBe(expected);
	});

	it('stays in the callout or the list item', () => {
		expect(new Typist('> $$\n> x‸\n> $$').type('tag').text).toBe('> $$\n> x\n> \\tag{‸}\n> $$');
		expect(new Typist('- $$\n  x‸\n  $$').type(' tag').text).toBe('- $$\n  x\n  \\tag{‸}\n  $$');
		expect(new Typist('> $$\n> x\n> ‸\n> $$').type('tag').text).toBe('> $$\n> x\n> \\tag{‸}\n> $$');
	});
});

describe('notes', () => {
	it.each([
		['align*', 'xteqywhere', 'x &= y &&\\text{where }‸'],
		['align*', 'x where y', 'x &&\\text{where } y‸'],
		['align*', 'x⏎wherey', '&x \\\\\n&\\qquad\\text{where }y‸'],
		['align*', 'xcausey', 'x &&\\because y‸'],
		['align*', 'xdescy', 'x &&(y‸)'],
		['cases', 'x if', 'x &\\text{if }‸'],
		['cases', 'xtabif', 'x &\\text{if }‸'],
		['cases', 'pif', 'p &\\text{if }‸'],
		['gather*', 'xs.t.', 'x \\qquad\\text{s.t. }‸'],
	])('in %s: %s becomes %s', (environment, keys, expected) => {
		expect(typeIn(environment, '‸', keys)).toBe(expected);
	});

	it('still follows the formula after a line break in the source', () => {
		expect(typeIn('align*', 'x &= y\n+ z‸', 'where')).toBe('x &= y\n+ z &&\\text{where }‸');
	});

	it('works without an environment', () => {
		expect(type('xwhere')).toBe('x \\qquad\\text{where }‸');
		expect(type('where')).toBe('\\text{where }‸');
	});
});

describe('rows that hang on the row above', () => {
	it.each([
		['x,⏎where', '&x, \\\\\n&\\qquad\\text{where }‸'],
		['x⏎if', '&x \\\\\n&\\qquad\\text{if }‸'],
		['x=y⏎s.t.', '&x=y \\\\\n&\\qquad\\text{s.t. }‸'],
		['x,⏎wherey,⏎wherez', '&x, \\\\\n&\\qquad\\text{where }y, \\\\\n&\\qquad\\text{where }z‸'],
	])('a note puts & in front of the row above: %s', (keys, expected) => {
		expect(typeIn('align*', '‸', keys)).toBe(expected);
	});

	it.each([
		['A⏎<>B', '&A \\\\\n\\Leftrightarrow\\;&B‸'],
		['A⏎=>B', '&A \\\\\n\\Rightarrow\\;&B‸'],
		['A⏎causeB', '&A \\\\\n\\because\\;&B‸'],
		['A⏎thereforeB', '&A \\\\\n\\therefore\\;&B‸'],
		['A⏎LeftrightarrowB', '&A \\\\\n\\Leftrightarrow\\;&B‸'],
		['A⏎RightarrowB', '&A \\\\\n\\Rightarrow\\;&B‸'],
		['A⏎<>B⏎<>C', '&A \\\\\n\\Leftrightarrow\\;&B \\\\\n\\Leftrightarrow\\;&C‸'],
		['<>B', '\\Leftrightarrow\\;&B‸'],
	])('a leading symbol stands before the column: %s', (keys, expected) => {
		expect(typeIn('align*', '‸', keys)).toBe(expected);
	});

	it.each([
		['align*', 'xteqy⏎where', 'x &= y \\\\\n&\\qquad\\text{where }‸'],
		['align*', 'xteqy⏎<>z', 'x &= y \\\\\n\\Leftrightarrow\\;&z‸'],
		['align*', '&x⏎where', '&x \\\\\n&\\qquad\\text{where }‸'],
	])('leaves a row above that has its & alone: %s, %s', (environment, keys, expected) => {
		expect(typeIn(environment, '‸', keys)).toBe(expected);
	});

	it.each([
		['align*', 'x<>y', 'x\\Leftrightarrow y‸'],
		['align*', 'A⏎x<>y', 'A \\\\\nx\\Leftrightarrow y‸'],
		['align*', 'A⏎<=B', 'A \\\\\n\\Leftarrow B‸'],
		['gather*', 'A⏎<>B', 'A \\\\\n\\Leftrightarrow B‸'],
		['cases', 'A⏎<>', 'A, \\\\\n\\Leftrightarrow‸'],
	])('a symbol elsewhere stays a symbol in %s: %s', (environment, keys, expected) => {
		expect(typeIn(environment, '‸', keys)).toBe(expected);
	});

	it('is not in a formula without an environment', () => {
		expect(type('<>B')).toBe('\\Leftrightarrow B‸');
	});

	it('takes the & away again with what needed it', () => {
		expect(typeIn('align*', '‸', 'x,⏎where⌫')).toBe('x, \\\\\nwher‸');
		expect(typeIn('align*', '‸', 'x,⏎where↶')).toBe('x, \\\\\nwhere‸');
		expect(typeIn('align*', '‸', 'A⏎<>⌫')).toBe('A \\\\\n<‸');
		expect(typeIn('align*', '‸', 'A⏎<>↶')).toBe('A \\\\\n<>‸');
		// An & that was there before stays.
		expect(typeIn('align*', '&x, \\\\\n‸', 'where⌫')).toBe('&x, \\\\\nwher‸');
	});

	it('keeps the & once typing goes on', () => {
		expect(typeIn('align*', '‸', 'x,⏎where y⌫')).toBe('&x, \\\\\n&\\qquad\\text{where } ‸');
	});

	it('finds the row above behind the argument of the environment', () => {
		const text = '$$\n\\begin{alignat}{2}\nx = 1 \\\\\n‸\n\\end{alignat}\n$$';
		expect(new Typist(text).type('where').text).toBe(
			'$$\n\\begin{alignat}{2}\n&x = 1 \\\\\n&\\qquad\\text{where }‸\n\\end{alignat}\n$$',
		);
	});

	it('finds the row above in a callout, after a gap and over several lines', () => {
		const inCallout = new Typist('> $$\n> \\begin{align*}\n> x, \\\\\n> ‸\n> \\end{align*}\n> $$').type('where').text;
		expect(inCallout).toBe('> $$\n> \\begin{align*}\n> &x, \\\\\n> &\\qquad\\text{where }‸\n> \\end{align*}\n> $$');
		expect(typeIn('align*', 'x \\\\[0.5em]\n‸', 'where')).toBe('&x \\\\[0.5em]\n&\\qquad\\text{where }‸');
		expect(typeIn('align*', 'x\n+ y, \\\\\n‸', 'where')).toBe('&x\n+ y, \\\\\n&\\qquad\\text{where }‸');
	});

	it('follows the settings', () => {
		const typeWith = (options: Parameters<typeof buildTables>[1], keys: string): string => {
			const typist = new Typist('$$\n\\begin{align*}\n‸\n\\end{align*}\n$$', 100, { tables: buildTables(data, options) });
			return typist.type(keys).text.split('\n').slice(2, -2).join('\n');
		};
		expect(typeWith({ noteWords }, 'A⏎<>B')).toBe('A \\\\\n\\Leftrightarrow B‸');
		expect(typeWith({ noteWords }, 'A⏎causeB')).toBe('&A \\\\\n&\\qquad\\because B‸');
		expect(typeWith({ noteWords, leadingSymbols: ['\\Leftarrow'] }, 'A⏎<=B')).toBe('&A \\\\\n\\Leftarrow\\;&B‸');
		expect(typeWith({ noteWords, leadingSymbols, annotationPrefix: false }, 'x⏎where')).toBe('x \\\\\n\\text{where }‸');
		expect(typeWith({ noteWords, leadingSymbols, annotationPrefix: false }, 'A⏎causeB')).toBe('&A \\\\\n\\because\\;&B‸');
	});
});

describe('Shift+Enter', () => {
	it.each([
		['x‸', 'x \\\\\n‸'],
		['x ‸', 'x \\\\\n‸'],
		['x‸ + y', 'x \\\\\n‸+ y'],
		['x \\\\‸', 'x \\\\\n‸'],
		['x‸ \\\\\ny', 'x \\\\\n‸\ny'],
		['x‸ \\\\[1em]\ny', 'x \\\\[1em]\n‸\ny'],
		['x \\\\[1em]‸', 'x \\\\[1em]\n‸'],
		['x \\\\*‸', 'x \\\\*\n‸'],
		['x \\\\ ‸', 'x \\\\\n‸'],
		// A bracket apart from `\\` is the start of the next row.
		['x‸ \\\\ [a]', 'x \\\\\n‸[a]'],
		['x,\\ ‸', 'x,\\ \\\\\n‸'],
		['\\frac{x‸}{y}', '\\frac{x}{y} \\\\\n‸'],
		['{x‸}_i^{2}', '{x}_i^{2} \\\\\n‸'],
		['\\left(x‸\\right)', '\\left(x\\right) \\\\\n‸'],
		['(x‸)', '(x \\\\\n‸)'],
		['\\text{if ‸}', '\\text{if } \\\\\n‸'],
		// No row ends between a symbol and its arguments and scripts.
		['\\frac{x}‸{y}', '\\frac{x}{y} \\\\\n‸'],
		['x‸_{i}^{2} + y', 'x_{i}^{2} \\\\\n‸+ y'],
		['x_{i}‸^2', 'x_{i}^2 \\\\\n‸'],
		['(x‸_{i})', '(x_{i} \\\\\n‸)'],
		['x‸_{i} \\\\\ny', 'x_{i} \\\\\n‸\ny'],
		['x‸_ + y', 'x_ + \\\\\n‸y'],
		['{x‸}_ + y', '{x}_ + \\\\\n‸y'],
		// What stands apart is a group of its own.
		['x ‸{y}', 'x \\\\\n‸{y}'],
		['x &‸{y}', 'x &\\\\\n‸{y}'],
		['‸{y}', '\\\\\n‸{y}'],
	])('starts a new row: %j', (rows, expected) => {
		expect(typeIn('align*', rows, '⏎')).toBe(expected);
		expect(typeIn('align*', rows, '⏎↶')).toBe(rows);
	});

	it.each([
		['x &\\text{if }y‸', 'x &\\text{if }y, \\\\\n‸'],
		['x &\\text{otherwise‸}', 'x &\\text{otherwise}, \\\\\n‸'],
		['x & y,‸', 'x & y, \\\\\n‸'],
		['\\text{if }a‸', '\\text{if }a, \\\\\n‸'],
		['x &\\text{otherwise.}‸', 'x &\\text{otherwise.} \\\\\n‸'],
		['x‸', 'x, \\\\\n‸'],
		['x &‸', 'x &\\\\\n‸'],
		['‸', '\\\\\n‸'],
		['x & y‸ \\\\\nz', 'x & y \\\\\n‸\nz'],
		['x‸_{i}', 'x_{i}, \\\\\n‸'],
	])('puts a comma after a row of cases: %j', (rows, expected) => {
		expect(typeIn('cases', rows, '⏎')).toBe(expected);
	});

	it('does the same in an empty row, whatever the environment is', () => {
		for (const name of ['align*', 'bmatrix']) {
			expect(typeIn(name, '1 \\\\\n‸', '⏎')).toBe('1 \\\\\n\\\\\n‸');
			expect(typeIn(name, '1 \\\\\n‸ \\\\\n2', '⏎')).toBe('1 \\\\\n \\\\\n‸\n2');
		}
		expect(new Typist('$‸$').type('mat1⏎⏎2').text).toBe('$\\begin{bmatrix}1 \\\\ 2‸\\end{bmatrix}$');
	});

	it('keeps what Tab selected', () => {
		expect(type('alisum⇥⏎x')).toBe('\\begin{align*}\n\\sum_{i=1}^{N} \\\\\nx‸\n\\end{align*}');
	});

	it('is left to the editor outside of environments', () => {
		expect(type('x⏎')).toBe('x<enter>‸');
		expect(new Typist('a‸').type('⏎').text).toBe('a<enter>‸');
	});

	it('is left to the editor where a brace does not close or a script has no symbol', () => {
		expect(typeIn('align*', '{x‸', '⏎')).toBe('{x<enter>‸');
		expect(typeIn('align*', '\\frac{x}‸{y', '⏎')).toBe('\\frac{x}<enter>‸{y');
		expect(typeIn('align*', 'x‸_', '⏎')).toBe('x<enter>‸_');
	});
});

describe('Tab in a matrix', () => {
	it.each([
		['mat1⇥2', '1 & 2‸'],
		['mat1⇥⇥2', '1 & & 2‸'],
		['mat⇥1', '& 1‸'],
		['mat1⇥2⏎3⇥4', '1 & 2 \\\\\n3 & 4‸'],
		['mat(1⇥2', '(1)2‸'],
		['mat(1⇥⇥2', '(1) & 2‸'],
		['matfraca⇥b⇥⇥c', '\\frac{a}{b} & c‸'],
		['matsum⇥3', '\\sum_{3‸=1}^{N}'],
	])('%s', (keys, expected) => {
		expect(type(keys)).toBe(`\\begin{bmatrix}\n${expected}\n\\end{bmatrix}`);
	});

	it('keeps the space before the next mark', () => {
		expect(typeIn('bmatrix', '1‸ \\\\\n2', '⇥3')).toBe('1 & 3‸ \\\\\n2');
	});

	it.each([
		['\\frac{a‸}{b} & c', '⇥', '\\frac{a}‸{b} & c'],
		['\\frac{a‸}{b} & c', '⇥⇥', '\\frac{a}{b}‸ & c'],
		['\\frac{a‸}{b} & c', '⇥⇥⇥d', '\\frac{a}{b} & d‸ & c'],
		['x‸_{i}^{2} + y', '⇥', 'x_{i}^{2}‸ + y'],
		['x_{i‸}^2', '⇥⇥', 'x_{i}^2‸'],
		['f(x‸)^{2}', '⇥⇥', 'f(x)^{2}‸'],
		['\\sqrt[3‸]{x}', '⇥⇥', '\\sqrt[3]{x}‸'],
		['(x‸_{i}', '⇥', '(x_{i}‸'],
		['x‸_ + y', '⇥', 'x_ +‸ y'],
		['\\sum‸_{i=1}^{n} a', '⇥', '\\sum_{i=1}^{n}‸ a'],
		// What stands apart is a group of its own.
		['a ‸{b}', '⇥', 'a & ‸{b}'],
		['a &‸{b}', '⇥', 'a & & ‸{b}'],
		['‸{a}', '⇥', '& ‸{a}'],
	])('goes behind the arguments and scripts of a symbol first: %j %s', (rows, keys, expected) => {
		expect(typeIn('bmatrix', rows, keys)).toBe(expected);
	});

	it('is left to the editor where a brace does not close or a script has no symbol', () => {
		expect(typeIn('bmatrix', '{a‸', '⇥')).toBe('{a<tab>‸');
		expect(typeIn('bmatrix', '\\frac{a}‸{b', '⇥')).toBe('\\frac{a}<tab>‸{b');
		expect(typeIn('bmatrix', 'x‸_', '⇥')).toBe('x<tab>‸_');
	});

	it('is left to the editor in a comment and in \\verb', () => {
		expect(typeIn('bmatrix', 'x % y‸_{i}', '⇥')).toBe('x % y<tab>‸_{i}');
		expect(typeIn('bmatrix', '\\verb|y‸_{i}|', '⇥')).toBe('\\verb|y<tab>‸_{i}|');
	});

	it('does not leave for a hole around the matrix', () => {
		expect(type('fracmat1⇥2')).toBe('\\frac{\\begin{bmatrix}\n1 & 2‸\n\\end{bmatrix}}{}');
	});

	it('stays on one line in inline formulas', () => {
		expect(new Typist('$‸$').type('mat1⇥2⏎3⇥4').text).toBe('$\\begin{bmatrix}1 & 2 \\\\ 3 & 4‸\\end{bmatrix}$');
	});
});

describe('Tab in other environments', () => {
	it('leaves them', () => {
		expect(type('alix⇥y')).toBe('\\begin{align*}\nx\n\\end{align*}y‸');
		expect(type('alicasex⇥⇥y')).toBe('\\begin{align*}\n\\begin{cases}\nx\n\\end{cases}\n\\end{align*}y‸');
	});

	it('leaves them from the end, also when the holes are forgotten', () => {
		expect(new Typist('$$\n\\begin{align*}\nx‸\n\\end{align*}\n$$').type('⇥').text).toBe(
			'$$\n\\begin{align*}\nx\n\\end{align*}‸\n$$',
		);
		expect(typeIn('align*', 'x‸ + y', '⇥')).toBe('x<tab>‸ + y');
	});
});

describe('conventions that are switched off', () => {
	it('puts a comma after a row of cases in a callout', () => {
		const typist = new Typist('> $$\n> \\begin{cases}\n> ‸\n> \\end{cases}\n> $$');
		expect(typist.type('ifa⏎ifb⏎x').text).toBe(
			'> $$\n> \\begin{cases}\n> \\text{if }a, \\\\\n> \\text{if }b, \\\\\n> x‸\n> \\end{cases}\n> $$',
		);
	});

	it('leaves the comma in cases to the user', () => {
		const typist = new Typist('$$\n\\begin{cases}\nx & y‸\n\\end{cases}\n$$', 100, { casesComma: false });
		expect(typist.type('⏎').text).toBe('$$\n\\begin{cases}\nx & y \\\\\n‸\n\\end{cases}\n$$');
	});

	it.each([
		['align*', 'xteqywhere z', 'x &= y\\text{where } z‸'],
		['cases', 'pif', 'p\\text{if }‸'],
		['align*', 'xdescy', 'x(y‸)'],
	])('puts nothing in front of a note in %s: %s', (environment, keys, expected) => {
		const tables = buildTables(data, { noteWords, annotationPrefix: false });
		const [begin, end] = [`$$\n\\begin{${environment}}\n`, `\n\\end{${environment}}\n$$`];
		const { text } = new Typist(`${begin}‸${end}`, 100, { tables }).type(keys);
		expect(text.slice(begin.length, -end.length)).toBe(expected);
	});
});

describe('words for notes', () => {
	const typeWith = (words: string[], keys: string): string => {
		const typist = new Typist('$$\n\\begin{align*}\n‸\n\\end{align*}\n$$', 100, { tables: buildTables(data, { noteWords: words }) });
		return typist.type(keys).text.split('\n').slice(2, -2).join('\n');
	};

	it('are those of the settings', () => {
		expect(typeWith(['since', 'if'], 'x since y')).toBe('x &&\\text{since } y‸');
		expect(typeWith(['since', 'if'], 'sinx')).toBe('\\sin x‸');
		expect(typeWith(['since'], 'xif')).not.toContain('\\text');
	});

	it('do not replace a name of snippets.js', () => {
		expect(typeWith(['sum'], 'sum')).toBe('\\sum‸');
	});
});
