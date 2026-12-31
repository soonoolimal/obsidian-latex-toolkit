import { describe, expect, it } from 'vitest';
import { numberTags } from '../../../src/core/equations/tags';

/** Numbers the tags of a formula with `n1`, `n2`, and so on. */
function number(tex: string): string | null {
	let count = 0;
	return numberTags(tex, () => `n${++count}`)?.tex ?? null;
}

/** A formula of several lines. */
function lines(...parts: string[]): string {
	return parts.join('\n');
}

describe('numberTags', () => {
	it.each([
		['x', lines('x', '\\tag{n1}')],
		['x = 1\n+ 2', lines('x = 1', '+ 2', '\\tag{n1}')],
		[lines('f = \\begin{cases}', 'a \\\\', 'b', '\\end{cases}'), lines('f = \\begin{cases}', 'a \\\\', 'b', '\\end{cases}', '\\tag{n1}')],
		[lines('\\begin{aligned}', 'a &= b', '\\end{aligned}'), lines('\\begin{aligned}', 'a &= b', '\\end{aligned}', '\\tag{n1}')],
		[lines('\\begin{flalign*}', 'a &= b', '\\end{flalign*}'), lines('\\begin{flalign*}', 'a &= b', '\\end{flalign*}', '\\tag{n1}')],
		[lines('\\begin{bmatrix} a & b \\end{bmatrix}'), lines('\\begin{bmatrix} a & b \\end{bmatrix}', '\\tag{n1}')],
		[lines('\\left\\{\\begin{aligned} a \\\\ b \\end{aligned}\\right.'), lines('\\left\\{\\begin{aligned} a \\\\ b \\end{aligned}\\right.', '\\tag{n1}')],
	])('puts a new tag at the end of %j', (tex, expected) => {
		expect(number(tex)).toBe(expected);
	});

	it.each(['align*', 'align', 'gather*', 'alignat*', 'multline*', 'equation*', 'eqnarray*'])(
		'puts a new tag into the last row of %s',
		(name) => {
			const tex = lines(`\\begin{${name}}`, 'a &= b \\\\', 'c &= d', `\\end{${name}}`);
			expect(number(tex)).toBe(lines(`\\begin{${name}}`, 'a &= b \\\\', 'c &= d', '\\tag{n1}', `\\end{${name}}`));
		},
	);

	it.each(['multline*', 'multline', 'equation*', 'equation'])('gives %s one number for all its rows', (name) => {
		const tex = lines(`\\begin{${name}}`, 'a = b \\tag{7} \\\\', 'c = d', `\\end{${name}}`);
		expect(number(tex)).toBe(lines(`\\begin{${name}}`, 'a = b \\\\', 'c = d', '\\tag{n1}', `\\end{${name}}`));
		const open = lines(`\\begin{${name}}`, 'a = b \\\\', 'c = d \\\\', `\\end{${name}}`);
		expect(number(open)).toBe(lines(`\\begin{${name}}`, 'a = b \\\\', 'c = d', '\\tag{n1} \\\\', `\\end{${name}}`));
		const off = lines(`\\begin{${name}}`, 'a = b \\tag{7} \\\\', 'c = d', '\\notag', `\\end{${name}}`);
		expect(number(off)).toBeNull();
	});

	it.each([
		[lines('\\begin{align*}', 'a &= b \\\\', 'c &= d \\\\', '\\end{align*}'), lines('\\begin{align*}', 'a &= b \\\\', 'c &= d', '\\tag{n1} \\\\', '\\end{align*}')],
		[lines('\\begin{align*}', 'a &= b \\\\[0.5em]', '\\end{align*}'), lines('\\begin{align*}', 'a &= b', '\\tag{n1} \\\\[0.5em]', '\\end{align*}')],
		[lines('\\begin{align*}', 'a &= b', '\\\\', '\\end{align*}'), lines('\\begin{align*}', 'a &= b', '\\tag{n1} \\\\', '\\end{align*}')],
		['x \\\\', lines('x', '\\tag{n1} \\\\')],
		[lines('\\begin{align*} a &= b \\end{align*}'), lines('\\begin{align*} a &= b', '\\tag{n1}', '\\end{align*}')],
		[lines('\\begin{alignat*}{2}', 'a &= b', '\\end{alignat*}'), lines('\\begin{alignat*}{2}', 'a &= b', '\\tag{n1}', '\\end{alignat*}')],
		[lines('\\begin{equation*}\\begin{split}', 'a &= b \\\\', 'c &= d', '\\end{split}\\end{equation*}'), lines('\\begin{equation*}\\begin{split}', 'a &= b \\\\', 'c &= d', '\\end{split}', '\\tag{n1}', '\\end{equation*}')],
	])('keeps the `\\\\` of the row behind the tag in %j', (tex, expected) => {
		expect(number(tex)).toBe(expected);
	});

	it.each([
		lines('x', '\\tag{n1}'),
		lines('\\begin{align*}', 'a &= b', '\\tag{n1} \\\\', 'c &= d', '\\tag{n2} \\\\[0.5em]', 'e &= f', '\\tag{n3}', '\\end{align*}'),
		lines('\\begin{align*}', 'a &= b \\\\', 'c &= d', '\\end{align*}', '\\tag{n1}'),
		lines('\\begin{align*}', '  a &= b', '\\tag{n1} \\\\', '', '  c &= d \\\\', '  e &= f % note', '\\tag{n2}', '\\end{align*}'),
		lines('f = \\begin{cases}', 'a, & x \\\\', 'b', '\\end{cases}', '\\tag{n1}'),
		lines('x', '\\tag{n1}', ''),
		lines('\\begin{align*}', 'a &= b', '\\tag{n1}', '', '\\end{align*}', '\\tag{n2}', ''),
		lines('\\begin{align*}', 'a &= b', '\\tag{n1} \\\\', 'c &= d', '\\end{align*}', '\\tag{n2}'),
		'\\tag{n1}',
	])('leaves a formula alone whose tags are in place: %j', (tex) => {
		expect(number(tex)).toBe(tex);
	});

	it.each([
		['x \\tag{1}', lines('x', '\\tag{n1}')],
		['x \\tag{1} + y', lines('x + y', '\\tag{n1}')],
		['\\tag{1} x', lines('x', '\\tag{n1}')],
		[lines('x', '  \\tag{1}'), lines('x', '\\tag{n1}')],
		[lines('x', '', '\\tag{1}', ''), lines('x', '\\tag{n1}', '')],
		[lines('\\begin{align*}', 'a &= b \\tag{1} \\\\', 'c &= d \\tag{2}', '\\end{align*}'), lines('\\begin{align*}', 'a &= b', '\\tag{n1} \\\\', 'c &= d', '\\tag{n2}', '\\end{align*}')],
		[lines('\\begin{align*}', 'a \\tag{1} &= b \\\\', '\\tag{2} c &= d', '\\end{align*}'), lines('\\begin{align*}', 'a &= b', '\\tag{n1} \\\\', 'c &= d', '\\tag{n2}', '\\end{align*}')],
		[lines('\\begin{align*}', 'a &= b \\\\', '\\tag{1}', 'c &= d', '\\end{align*}'), lines('\\begin{align*}', 'a &= b \\\\', 'c &= d', '\\tag{n1}', '\\end{align*}')],
		[lines('\\begin{align*}', 'a &= b \\tag{1} \\\\ c &= d \\tag{2} \\\\ e &= f', '\\end{align*}'), lines('\\begin{align*}', 'a &= b', '\\tag{n1} \\\\', 'c &= d', '\\tag{n2} \\\\', 'e &= f', '\\tag{n3}', '\\end{align*}')],
		[lines('\\begin{align*}', 'a &= b', '\\tag{1}', '\\\\[0.5em]', 'c &= d', '\\end{align*}'), lines('\\begin{align*}', 'a &= b', '\\tag{n1} \\\\[0.5em]', 'c &= d', '\\tag{n2}', '\\end{align*}')],
		[lines('\\begin{align*}', 'a &= b \\end{align*} \\tag{1}'), lines('\\begin{align*}', 'a &= b \\end{align*}', '\\tag{n1}')],
		[lines('f = \\begin{cases}', 'a \\\\', 'b', '\\tag{1}', '\\end{cases}'), lines('f = \\begin{cases}', 'a \\\\', 'b', '\\end{cases}', '\\tag{n1}')],
		[lines('\\begin{aligned}', 'a &= b \\tag{1}', '\\end{aligned}'), lines('\\begin{aligned}', 'a &= b', '\\end{aligned}', '\\tag{n1}')],
		[lines('\\begin{align*}', 'a &= \\begin{cases} b \\\\ c \\tag{1} \\end{cases} \\\\', 'd &= e', '\\end{align*}'), lines('\\begin{align*}', 'a &= \\begin{cases} b \\\\ c \\end{cases}', '\\tag{n1} \\\\', 'd &= e', '\\tag{n2}', '\\end{align*}')],
		['{x \\tag{1}}', lines('{x }', '\\tag{n1}')],
		[lines('a &= b % why', '\\tag{1} % here'), lines('a &= b % why', '% here', '\\tag{n1}')],
	])('moves the tags of %j into place', (tex, expected) => {
		expect(number(tex)).toBe(expected);
	});

	it.each([
		[lines('\\begin{align*}', 'a &= b \\\\', '\\tag{1}', '\\end{align*}'), lines('\\begin{align*}', 'a &= b', '\\tag{n1} \\\\', '\\end{align*}')],
		[lines('\\begin{align*}', 'a &= b \\\\ \\tag{1} \\end{align*}'), lines('\\begin{align*}', 'a &= b', '\\tag{n1} \\\\', '\\end{align*}')],
		[lines('x \\\\', '\\tag{1}'), lines('x', '\\tag{n1} \\\\')],
	])('moves a tag out of the empty row behind the last `\\\\` in %j', (tex, expected) => {
		expect(number(tex)).toBe(expected);
	});

	it.each([
		[lines('\\begin{align*}', 'a &= b', '\\tag{} \\\\', 'c &= d \\\\', 'e &= f', '\\end{align*}'), lines('\\begin{align*}', 'a &= b', '\\tag{n1} \\\\', 'c &= d \\\\', 'e &= f', '\\tag{n2}', '\\end{align*}')],
		[lines('\\begin{align*}', 'a &= b', '\\tag{7} \\\\', 'c &= d \\\\', '\\end{align*}'), lines('\\begin{align*}', 'a &= b', '\\tag{n1} \\\\', 'c &= d', '\\tag{n2} \\\\', '\\end{align*}')],
		[lines('\\begin{gather*}', 'a \\tag{7} \\\\ b \\\\ c', '\\end{gather*}'), lines('\\begin{gather*}', 'a', '\\tag{n1} \\\\', 'b \\\\ c', '\\tag{n2}', '\\end{gather*}')],
	])('adds a tag to the end of %j, whose rows above have one', (tex, expected) => {
		expect(number(tex)).toBe(expected);
	});

	it.each([
		lines('\\begin{align*}', 'a &= b', '\\tag{n1} \\\\', 'c &= d', '\\end{align*}', '\\tag{n2}'),
		lines('\\begin{align*}', 'a &= b \\\\', 'c &= d', '\\tag{n1}', '\\end{align*}'),
		lines('\\begin{align*}', 'a &= b', '\\tag{n1} \\\\', 'c &= d', '\\tag{n2} \\\\', '\\end{align*}'),
	])('adds none to %j, which has one at its end', (tex) => {
		expect(number(tex)).toBe(tex);
	});

	it.each([
		[lines('\\begin{align*}', 'a &= b', '\\tag{} \\\\', 'c &= d \\\\', 'e &= f', '\\tag{9}', '\\end{align*}'), lines('\\begin{align*}', 'a &= b', '\\tag{n1} \\\\', 'c &= d \\\\', 'e &= f', '\\tag{n2}', '\\end{align*}')],
		[lines('x', '\\tag{*}'), lines('x', '\\tag{n1}')],
		[lines('x', '\\tag{$\\star$}'), lines('x', '\\tag{n1}')],
		[lines('x', '\\tag*{3}'), lines('x', '\\tag*{n1}')],
		['x \\tag 3', lines('x', '\\tag{n1}')],
		['x \\tag3 + y', lines('x + y', '\\tag{n1}')],
		['x \\tag', lines('x', '\\tag{n1}')],
	])('numbers every tag of %j from top to bottom', (tex, expected) => {
		expect(number(tex)).toBe(expected);
	});

	it.each([
		['x \\tag{1} \\tag{2}', lines('x', '\\tag{n1}')],
		['x \\tag{} \\tag{2}', lines('x', '\\tag{n1}')],
		['x \\tag{1} \\tag*{2}', lines('x', '\\tag*{n1}')],
		[lines('\\begin{align*}', 'a &= b', '\\tag{1}', '\\tag{2} \\\\', 'c', '\\end{align*}'), lines('\\begin{align*}', 'a &= b', '\\tag{n1} \\\\', 'c', '\\tag{n2}', '\\end{align*}')],
		[lines('\\begin{align*}', 'a &= b \\tag{1} \\\\', '\\tag{2}', '\\end{align*}'), lines('\\begin{align*}', 'a &= b', '\\tag{n1} \\\\', '\\end{align*}')],
		[lines('\\begin{multline*}', 'a \\tag{1} \\\\', 'b \\tag{2}', '\\end{multline*}'), lines('\\begin{multline*}', 'a \\\\', 'b', '\\tag{n1}', '\\end{multline*}')],
	])('gives one number to a row with several tags in %j', (tex, expected) => {
		expect(number(tex)).toBe(expected);
	});

	it('lets every label of a row lead to its number', () => {
		expect(numberTags('x \\tag{1} \\tag{2}', () => '7')?.renamed).toEqual([
			['1', '7'],
			['2', '7'],
		]);
	});

	it.each([
		['x \\tag{1', lines('x \\tag{1', '\\tag{n1}')],
		['x \\tag{a \\\\ b', lines('x \\tag{a \\\\ b', '\\tag{n1}')],
		[lines('\\begin{align*}', 'a \\tag{1 \\\\', 'b', '\\end{align*}'), lines('\\begin{align*}', 'a \\tag{1 \\\\', 'b', '\\tag{n1}', '\\end{align*}')],
	])('keeps what follows a label that nothing closes in %j', (tex, expected) => {
		expect(number(tex)).toBe(expected);
	});

	it.each([
		['a = \\text{50% of} b \\tag{4}', lines('a = \\text{50% of} b', '\\tag{n1}')],
		[
			lines('\\begin{align}', 'a &= \\text{x % y} \\tag{3} \\\\', 'b &= \\mathbf{z % w} \\tag{4}', '\\end{align}'),
			lines('\\begin{align}', 'a &= \\text{x % y}', '\\tag{n1} \\\\', 'b &= \\mathbf{z % w}', '\\tag{n2}', '\\end{align}'),
		],
		['\\begin{align} \\frac{x % note}{y} \\tag{7} \\\\ c \\tag{8} \\end{align}', lines('\\begin{align} \\frac{x % note}{y}', '\\tag{n1} \\\\', 'c', '\\tag{n2}', '\\end{align}')],
		['x \\verb|\\tag{1}| \\verb+\\\\+ y', lines('x \\verb|\\tag{1}| \\verb+\\\\+ y', '\\tag{n1}')],
		// Brackets with nothing in them belong to the `\\`: no row starts with them.
		[lines('\\begin{align}', 'a \\\\[]', '\\end{align}'), lines('\\begin{align}', 'a', '\\tag{n1} \\\\[]', '\\end{align}')],
	])('reads %j as MathJax does, where a command takes its argument', (tex, expected) => {
		expect(number(tex)).toBe(expected);
	});

	// MathJax refuses these. The tag goes behind the text, where the next run finds it again.
	it.each(['a \\verb', 'a \\verb|x', 'a \\verb|x \\tag{3}', lines('\\begin{align*}', 'a \\verb|x \\\\ b', '\\end{align*}')])(
		'gives %j one number, however often it runs',
		(tex) => {
			const once = number(tex) ?? '';
			expect(once.match(/\\tag\{n1\}/g)).toHaveLength(1);
			expect(once.endsWith('\\tag{n1}') || once.endsWith('\\tag{n1}\n\\end{align*}')).toBe(true);
			expect(number(once)).toBe(once);
		},
	);

	it('reads no label out of a comment', () => {
		expect(number('x \\tag % c\ny')).toBe(lines('x % c', 'y', '\\tag{n1}'));
	});

	it.each([
		// One letter or one digit is the label of a tag without braces.
		['x \\tag 7', lines('x', '\\tag{n1}')],
		['x \\tag a', lines('x', '\\tag{n1}')],
		['x \\tag* a', lines('x', '\\tag*{n1}')],
		['x \\tag 12', lines('x 2', '\\tag{n1}')],
		// Anything else stays in the formula.
		[lines('\\begin{align*}', 'a &= b \\tag', '\\end{align*}'), lines('\\begin{align*}', 'a &= b', '\\tag{n1}', '\\end{align*}')],
		[lines('\\begin{align*}', 'a &= b \\tag \\\\', 'c &= d', '\\end{align*}'), lines('\\begin{align*}', 'a &= b', '\\tag{n1} \\\\', 'c &= d', '\\tag{n2}', '\\end{align*}')],
		[lines('\\begin{align*}', 'a \\tag & b \\\\', 'c', '\\end{align*}'), lines('\\begin{align*}', 'a & b', '\\tag{n1} \\\\', 'c', '\\tag{n2}', '\\end{align*}')],
		['{x \\tag} + y', lines('{x } + y', '\\tag{n1}')],
		['x \\tag \\alpha + y', lines('x \\alpha + y', '\\tag{n1}')],
		['x \\tag (1)', lines('x (1)', '\\tag{n1}')],
		['x \\tag \\text{A}', lines('x \\text{A}', '\\tag{n1}')],
		['x \\tag', lines('x', '\\tag{n1}')],
	])('cuts nothing but the label out with a tag without braces in %j', (tex, expected) => {
		expect(number(tex)).toBe(expected);
	});

	it('leaves a `\\notag` behind a tag without braces what it is', () => {
		expect(number('x \\tag \\notag')).toBeNull();
	});

	it.each([
		['x \\tagged{1}', lines('x \\tagged{1}', '\\tag{n1}')],
		['x \\\\tag{1}', lines('x \\\\tag{1}', '\\tag{n1}')],
		['x % \\tag{1}', lines('x % \\tag{1}', '\\tag{n1}')],
		['x \\verb|\\tag{1}|', lines('x \\verb|\\tag{1}|', '\\tag{n1}')],
		['a \\% \\tag{1}', lines('a \\%', '\\tag{n1}')],
	])('tells a tag from what only looks like one in %j', (tex, expected) => {
		expect(number(tex)).toBe(expected);
	});

	it.each([
		'',
		' \n ',
		'x \\notag',
		lines('x', '\\notag'),
		'x \\tag{3} \\notag',
		lines('\\begin{align*}', 'a &= b \\\\', 'c &= d', '\\notag', '\\end{align*}'),
		lines('\\begin{align*}', 'a &= b \\\\', '\\notag', '\\end{align*}'),
		lines('\\begin{align*}', 'a &= b \\\\', 'c &= d', '\\end{align*}', '\\notag'),
		lines('f = \\begin{cases}', 'a \\\\', 'b', '\\end{cases}', '\\notag'),
		// A formula that holds a comment and nothing else is empty.
		'% later',
		// `\nonumber` is the older name of `\notag`.
		'x \\nonumber',
		lines('\\begin{align*}', 'a &= b \\\\', 'c &= d \\nonumber', '\\end{align*}'),
	])('gives no number to %j', (tex) => {
		expect(number(tex)).toBeNull();
	});

	it.each([
		// A row that holds a comment and nothing else is empty: its number would not be drawn.
		[lines('\\begin{align*}', 'a \\\\', '% note', '\\end{align*}'), lines('\\begin{align*}', 'a', '\\tag{n1} \\\\', '% note', '\\end{align*}')],
		[lines('\\begin{align*}', 'a \\\\ % note', '\\end{align*}'), lines('\\begin{align*}', 'a', '\\tag{n1} \\\\', '% note', '\\end{align*}')],
		[lines('\\begin{align*}', 'a \\\\', '% \\tag{9}', '\\tag{2}', '\\end{align*}'), lines('\\begin{align*}', 'a', '\\tag{n1} \\\\', '% \\tag{9}', '\\end{align*}')],
		// Comments around an environment leave its rows what they are.
		[lines('% lead', '\\begin{align*}', 'a \\\\', 'b', '\\end{align*} % trail'), lines('% lead', '\\begin{align*}', 'a \\\\', 'b', '\\tag{n1}', '\\end{align*} % trail')],
		// A formula that ends with `\\` and a comment has its tag before the `\\`.
		['x \\\\ % c', lines('x', '\\tag{n1} \\\\', '% c')],
		// A tag never shares a line with a comment before it.
		['x % c', lines('x % c', '\\tag{n1}')],
	])('reads %j as MathJax does, without its comments', (tex, expected) => {
		expect(number(tex)).toBe(expected);
	});

	it.each([
		[lines('\\begin{align*}', 'a &= b', '\\tag{} \\\\', 'c &= d', '\\notag', '\\end{align*}'), lines('\\begin{align*}', 'a &= b', '\\tag{n1} \\\\', 'c &= d', '\\notag', '\\end{align*}')],
		[lines('\\begin{align*}', 'a &= b \\tag{1} \\\\', 'c &= d', '\\end{align*}', '\\notag'), lines('\\begin{align*}', 'a &= b', '\\tag{n1} \\\\', 'c &= d', '\\end{align*}', '\\notag')],
		[lines('\\begin{align*}', 'a &= b \\notag \\\\', 'c &= d', '\\end{align*}'), lines('\\begin{align*}', 'a &= b \\notag \\\\', 'c &= d', '\\tag{n1}', '\\end{align*}')],
		[lines('\\begin{align*}', 'a &= b \\tag{5} \\notag \\\\', 'c &= d \\tag{6}', '\\end{align*}'), lines('\\begin{align*}', 'a &= b \\tag{5} \\notag \\\\', 'c &= d', '\\tag{n1}', '\\end{align*}')],
	])('gives no number to a row with `\\notag` in %j', (tex, expected) => {
		expect(number(tex)).toBe(expected);
	});

	it('numbers a formula whose `\\notag` is a comment', () => {
		expect(number('x % \\notag')).toBe(lines('x % \\notag', '\\tag{n1}'));
	});

	it('tells which labels changed', () => {
		const tex = lines('\\begin{align*}', 'a \\tag{ 1.1 } \\\\', 'b \\tag{} \\\\', 'c \\tag{A}', '\\end{align*}');
		let count = 0;
		const result = numberTags(tex, () => `2.${++count}`);
		expect(result?.renamed).toEqual([
			['1.1', '2.1'],
			['A', '2.3'],
		]);
	});

	it('has no old label for a new tag', () => {
		expect(numberTags('x', () => '1')?.renamed).toEqual([]);
	});
});
