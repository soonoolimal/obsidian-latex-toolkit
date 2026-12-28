import { describe, expect, it } from 'vitest';
import { environmentLabel, ENVIRONMENTS, environmentSample, isLength, widenRows } from '../../../src/core/display/row-gap';

const GAP = { size: '0.5em', environments: new Set(['align', 'gather', 'cases']) };
const widen = (tex: string): string => widenRows(tex, GAP);

describe('widenRows', () => {
	it.each([
		['\\begin{align}\na \\\\\nb\n\\end{align}', '\\begin{align}\na \\\\[0.5em]\nb\n\\end{align}'],
		['\\begin{align*}a\\\\b\\end{align*}', '\\begin{align*}a\\\\[0.5em]b\\end{align*}'],
		['\\begin{gather}a\\\\b\\\\c\\end{gather}', '\\begin{gather}a\\\\[0.5em]b\\\\[0.5em]c\\end{gather}'],
		['f=\\begin{cases}a&b\\\\c&d\\end{cases}', 'f=\\begin{cases}a&b\\\\[0.5em]c&d\\end{cases}'],
		['\\begin{align}a\\\\*b\\end{align}', '\\begin{align}a\\\\*[0.5em]b\\end{align}'],
		['\\begin{align}a\\\\ % note\nb\\end{align}', '\\begin{align}a\\\\[0.5em] % note\nb\\end{align}'],
		['\\begin{align}a&\\{b\\\\c\\}\\end{align}', '\\begin{align}a&\\{b\\\\[0.5em]c\\}\\end{align}'],
	])('widens the rows of a listed environment: %j', (tex, expected) => {
		expect(widen(tex)).toBe(expected);
	});

	it.each([
		'\\begin{bmatrix}1\\\\2\\end{bmatrix}',
		'\\begin{aligned}a\\\\b\\end{aligned}',
		'\\begin{align}\\begin{bmatrix}1\\\\2\\end{bmatrix}\\end{align}',
		'\\begin{align}\\sum_{\\substack{a\\\\b}}\\end{align}',
		'\\begin{align}\\text{a\\\\b}\\end{align}',
		'a\\\\b',
	])('leaves other rows alone: %j', (tex) => {
		expect(widen(tex)).toBe(tex);
	});

	it('only looks at the innermost environment', () => {
		const tex = '\\begin{align}a\\\\\\begin{bmatrix}1\\\\2\\end{bmatrix}\\\\b\\end{align}';
		expect(widen(tex)).toBe('\\begin{align}a\\\\[0.5em]\\begin{bmatrix}1\\\\2\\end{bmatrix}\\\\[0.5em]b\\end{align}');
	});

	it.each(['\\\\[1em]', '\\\\[0pt]', '\\\\*[1em]', '\\\\ [ 1.5 em ]', '\\\\[-0.2em]', '\\\\[+.5em]'])(
		'keeps a gap that was written: %j',
		(end) => {
			const tex = `\\begin{align}a${end}b\\end{align}`;
			expect(widen(tex)).toBe(tex);
		},
	);

	it.each(['\\\\\n[x]&b', '\\\\[x]&b', '\\\\ [0,1]'])('does not take a bracket for a gap: %j', (rest) => {
		expect(widen(`\\begin{align}a${rest}\\end{align}`)).toBe(
			`\\begin{align}a${rest.replace('\\\\', '\\\\[0.5em]')}\\end{align}`,
		);
	});

	it.each(['\\\\\\end{align}', '\\\\\n\\end{align}', '\\\\ % note\n% note\n\\end{align}'])(
		'leaves the last row alone: %j',
		(end) => {
			const tex = `\\begin{align}a${end}`;
			expect(widen(tex)).toBe(tex);
		},
	);

	it('leaves comments alone', () => {
		const tex = '\\begin{align}a % \\\\ b } \\end{align}\n c\\end{align}';
		expect(widen(tex)).toBe(tex);
		expect(widen('\\begin{align}5\\% \\\\ b\\end{align}')).toBe('\\begin{align}5\\% \\\\[0.5em] b\\end{align}');
	});

	it('is quick with many percent signs', () => {
		const tex = `\\begin{align}a\\\\${'%'.repeat(5000)}\nb\\end{align}`;
		expect(widen(tex)).toContain('\\\\[0.5em]%');
	});

	it('changes nothing without environments', () => {
		const tex = '\\begin{align}a\\\\b\\end{align}';
		expect(widenRows(tex, { size: '0.5em', environments: new Set<string>() })).toBe(tex);
	});
});

describe('the environments to choose from', () => {
	it('stand there once, without `*`', () => {
		expect(new Set(ENVIRONMENTS).size).toBe(ENVIRONMENTS.length);
		expect(ENVIRONMENTS.filter((name) => !/^[A-Za-z]+$/.test(name))).toEqual([]);
	});

	it.each(ENVIRONMENTS)('gives %s a gap', (name) => {
		const environments = new Set([name]);
		expect(widenRows(environmentSample(name), { size: '1em', environments })).toContain(' \\\\[1em] b');
	});

	it('names the ones with `*` too', () => {
		expect(environmentLabel('align')).toBe('align, align*');
		expect(environmentLabel('aligned')).toBe('aligned');
		expect(environmentSample('alignat')).toBe('\\begin{alignat*}{1} a \\\\ b \\end{alignat*}');
		expect(environmentSample('array')).toBe('\\begin{array}{c} a \\\\ b \\end{array}');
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
