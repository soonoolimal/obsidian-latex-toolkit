import { describe, expect, it } from 'vitest';
import { type HeadingRule, numberNote, type Numbering } from '../../../src/core/equations/number';
import { applyChanges } from '../../../src/core/text/changes';

const HEADINGS: HeadingRule = { levels: 3, fromFirst: true };

function numbering(text: string, headings = HEADINGS): Numbering {
	const result = numberNote(text, headings);
	if ('unclosed' in result) throw new Error(`unclosed on line ${result.unclosed}`);
	return result;
}

function number(text: string, headings = HEADINGS): string {
	return applyChanges(text, numbering(text, headings).changes);
}

/** The numbers of a note whose formulas are all `$$x$$`. */
function numbers(text: string, headings = HEADINGS): string[] {
	return [...number(text, headings).matchAll(/\\tag\{([^}]*)\}/g)].map((match) => match[1] ?? '');
}

function note(...lines: string[]): string {
	return lines.join('\n');
}

describe('numberNote: numbers', () => {
	it('leaves the formulas of a footnote as they are and does not count them', () => {
		const text = note('$$x$$', '', '[^1]:$$y$$', '[^2]: $$', '    y \\tag{7}', '    $$', '', '$$x$$');
		expect(number(text)).toBe(
			note('$$', 'x', '\\tag{1}', '$$', '', '[^1]:$$y$$', '[^2]: $$', '    y \\tag{7}', '    $$', '', '$$', 'x', '\\tag{2}', '$$'),
		);
	});

	it.each([
		['$$x$$\n$$x$$', ['1', '2']],
		['$$x$$\n# A\n$$x$$\n$$x$$\n# B\n$$x$$', ['1', '1.1', '1.2', '2.1']],
		['# A\n$$x$$\n## B\n$$x$$\n$$x$$\n## C\n$$x$$\n# D\n$$x$$', ['1.1', '1.1.1', '1.1.2', '1.2.1', '2.1']],
		['# A\n## B\n### C\n$$x$$\n$$x$$\n### D\n$$x$$', ['1.1.1.1', '1.1.1.2', '1.1.2.1']],
		['# A\n## B\n### C\n#### D\n$$x$$\n##### E\n$$x$$\n###### F\n$$x$$\n#### G\n$$x$$', ['1.1.1.1', '1.1.1.2', '1.1.1.3', '1.1.1.4']],
		['# A\n### C\n$$x$$\n## B\n$$x$$', ['1.1.1', '1.2.1']],
		['## B\n$$x$$\n# A\n$$x$$\n## C\n$$x$$', ['1.1', '2.1', '2.1.1']],
		['# A\n# B\n# C\n$$x$$', ['3.1']],
	])('follow the headings of %j', (text, expected) => {
		expect(numbers(text)).toEqual(expected);
	});

	it.each([
		['# A\n$$x$$\n```\n# B\n$$x$$\n```\n$$x$$', ['1.1', '1.2']],
		['# A\n$$x$$\n%%\n# B\n$$x$$\n%%\n$$x$$', ['1.1', '1.2']],
		['# A\n$$x$$\n> # B\n> $$x$$\n\n$$x$$', ['1.1', '1.2', '1.3']],
		['---\n# no: heading\n---\n$$x$$', ['1']],
		['$$x$$\n$$y \\notag$$\n$$x$$', ['1', '2']],
		['$$x$$\n$$\n$$\n$$x$$', ['1', '2']],
		['$$x$$\ntext $$y$$ text\n$$x$$', ['1', '2']],
	])('skip what takes no number in %j', (text, expected) => {
		expect(numbers(text)).toEqual(expected);
	});
});

describe('numberNote: without headings', () => {
	const NONE: HeadingRule = { levels: 0, fromFirst: true };

	it.each([
		['$$x$$\n# A\n$$x$$\n## B\n$$x$$\n# C\n$$x$$', ['1', '2', '3', '4']],
		['# A\n$$\n\\begin{align*}\na \\tag{2.1} \\\\\nb\n\\end{align*}\n$$\n$$x$$', ['1', '2', '3']],
		['# A\n$$\nx\n\\notag\n$$\n## B\n$$x \\tag{1.1.1}$$', ['1']],
		// The number of the first heading is not used either.
		['# 5. A\n$$x$$\n$$x$$', ['1', '2']],
	])('counts through the note in %j', (text, expected) => {
		expect(numbers(text, NONE)).toEqual(expected);
	});

	it('tells the numbers that the headings gave before', () => {
		expect([...numbering('# A\n$$x \\tag{1.1}$$\n$$y \\tag{1.2}$$', NONE).renamed]).toEqual([
			['1.1', '1'],
			['1.2', '2'],
		]);
	});
});

describe('numberNote: with fewer levels of headings', () => {
	const NOTE = '$$x$$\n# A\n$$x$$\n## B\n$$x$$\n### C\n$$x$$\n#### H\n$$x$$\n## D\n$$x$$\n# E\n### F\n$$x$$\n## G\n$$x$$';

	it.each([
		[0, ['1', '2', '3', '4', '5', '6', '7', '8']],
		[1, ['1', '1.1', '1.2', '1.3', '1.4', '1.5', '2.1', '2.2']],
		[2, ['1', '1.1', '1.1.1', '1.1.2', '1.1.3', '1.2.1', '2.1.1', '2.2.1']],
		[3, ['1', '1.1', '1.1.1', '1.1.1.1', '1.1.1.2', '1.2.1', '2.1.1', '2.2.1']],
		// The settings stop at three. The count itself has no limit.
		[4, ['1', '1.1', '1.1.1', '1.1.1.1', '1.1.1.1.1', '1.2.1', '2.1.1', '2.2.1']],
	])('a number follows %d of them', (levels, expected) => {
		expect(numbers(NOTE, { levels, fromFirst: true })).toEqual(expected);
	});

	it.each([
		// The depth of a heading is the number of headings around it, whatever its marks.
		[1, '## B\n$$x$$\n### C\n$$x$$\n# A\n$$x$$\n###### F\n$$x$$', ['1.1', '1.2', '2.1', '2.2']],
		[2, '### C\n$$x$$\n###### F\n$$x$$\n#### D\n$$x$$\n##### E\n$$x$$\n# A\n$$x$$', ['1.1', '1.1.1', '1.2.1', '1.2.2', '2.1']],
		// A heading that is passed over does not start the count again.
		[1, '# A\n$$x$$\n## B\n## C\n$$x$$\n# D\n## E\n$$x$$\n$$x$$', ['1.1', '1.2', '2.1', '2.2']],
	])('with %d, %j', (levels, text, expected) => {
		expect(numbers(text, { levels, fromFirst: true })).toEqual(expected);
	});

	it('gives every formula a number of its own, however the headings are mixed', () => {
		let seed = 11;
		const random = (): number => {
			seed = (seed + 0x6d2b79f5) | 0;
			let value = Math.imul(seed ^ (seed >>> 15), 1 | seed);
			value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
			return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
		};
		for (let round = 0; round < 400; round++) {
			const lines = Array.from({ length: 12 }, () => (random() < 0.5 ? '$$x$$' : `${'#'.repeat(1 + Math.floor(random() * 6))} A`));
			for (const levels of [0, 1, 2, 3]) {
				const given = numbers(lines.join('\n'), { levels, fromFirst: true });
				expect(new Set(given).size).toBe(given.length);
				expect(given.every((one) => one.split('.').length <= levels + 1)).toBe(true);
			}
		}
	});
});

describe('numberNote: the number of the first heading', () => {
	it.each([
		['# 0. Basics\n$$x$$\n$$x$$\n# 1. Next\n$$x$$', ['0.1', '0.2', '1.1']],
		['# 3. Third\n$$x$$\n## 3.1 Part\n$$x$$\n# Other\n$$x$$', ['3.1', '3.1.1', '4.1']],
		['## 12. A\n$$x$$\n# B\n$$x$$', ['12.1', '13.1']],
		['# 3.\n$$x$$', ['3.1']],
		['#   03.   A\n$$x$$', ['3.1']],
		['###### 7.\tA\n$$x$$', ['7.1']],
		// What stands above it is counted apart as always.
		['$$x$$\n# 0. A\n$$x$$', ['1', '0.1']],
	])('is where the headings count from in %j', (text, expected) => {
		expect(numbers(text)).toEqual(expected);
	});

	it.each([
		// Only the first heading is asked, and the others count on from it.
		['# A\n$$x$$\n# 5. B\n$$x$$', ['1.1', '2.1']],
		['# 2. A\n$$x$$\n# 7. B\n$$x$$\n# 2. C\n$$x$$', ['2.1', '3.1', '4.1']],
		['# 2. A\n## 5. B\n$$x$$', ['2.1.1']],
		// A heading that is not counted is not the first one.
		['> # 7. Q\n\n# A\n$$x$$', ['1.1']],
		['```\n# 7. A\n```\n# 2. B\n$$x$$', ['2.1']],
	])('is not read from the other headings in %j', (text, expected) => {
		expect(numbers(text)).toEqual(expected);
	});

	it.each(['# 1.2 A', '# 1.2. A', '# 2024 in review', '# 3.A', '# 3) A', '# (3) A', '# No. 3', '# 1234567890. A', '# -1. A', '# ３. A', '# **3.** A', '# .3 A'])(
		'is not read from %j',
		(heading) => {
			expect(numbers(`${heading}\n$$x$$`)).toEqual(['1.1']);
		},
	);

	it('is not used when turned off', () => {
		expect(numbers('# 0. A\n$$x$$\n# 1. B\n$$x$$', { levels: 3, fromFirst: false })).toEqual(['1.1', '2.1']);
	});

	it('gives the same numbers on a second run', () => {
		const once = number('# 0. A\n$$x$$\n## B\n$$x$$');
		expect(number(once)).toBe(once);
	});
});

describe('numberNote: layout', () => {
	it.each([
		['$$x$$', note('$$', 'x', '\\tag{1}', '$$')],
		['$$ x = 1 $$', note('$$', 'x = 1', '\\tag{1}', '$$')],
		['$$x \\tag{7}$$', note('$$', 'x', '\\tag{1}', '$$')],
		['$$a\n+ b$$', note('$$', 'a', '+ b', '\\tag{1}', '$$')],
		['$$\nx\n$$', note('$$', 'x', '\\tag{1}', '$$')],
		['> $$x$$', note('> $$', '> x', '> \\tag{1}', '> $$')],
		['> [!note]\n> $$\n> x\n> $$', note('> [!note]', '> $$', '> x', '> \\tag{1}', '> $$')],
		['> > $$\n> > x\n> > $$', note('> > $$', '> > x', '> > \\tag{1}', '> > $$')],
		['>$$\n>x\n>$$', note('>$$', '>x', '>\\tag{1}', '>$$')],
		['> $$\nx\n> $$', note('> $$', 'x', '> \\tag{1}', '> $$')],
		['- $$x$$', note('- $$', '  x', '  \\tag{1}', '  $$')],
		['- a\n  $$\n  x\n  $$', note('- a', '  $$', '  x', '  \\tag{1}', '  $$')],
		['1. $$x$$', note('1. $$', '   x', '   \\tag{1}', '   $$')],
		['- a\n\t- $$\n\t  x\n\t  $$', note('- a', '\t- $$', '\t  x', '\t  \\tag{1}', '\t  $$')],
		['> - $$x$$', note('> - $$', '>   x', '>   \\tag{1}', '>   $$')],
		['  $$\n    x\n  $$', note('  $$', '    x', '  \\tag{1}', '  $$')],
		[
			note('> $$', '> \\begin{align*}', '>   a &= b \\tag{3} \\\\', '>   c &= d', '> \\end{align*}', '> $$'),
			note('> $$', '> \\begin{align*}', '>   a &= b', '> \\tag{1} \\\\', '>   c &= d', '> \\tag{2}', '> \\end{align*}', '> $$'),
		],
	])('writes %j with its tag', (text, expected) => {
		expect(number(text)).toBe(expected);
	});

	it('changes nothing but the numbers of formulas that are laid out already', () => {
		const text = note(
			'# A',
			'$$',
			'\\begin{align*}',
			'a &= b',
			'\\tag{4} \\\\[0.5em]',
			'c &= d',
			'\\tag{5}',
			'\\end{align*}',
			'$$',
			'text',
			'> $$  ',
			'> x',
			'> \\tag{1.2}',
			'>  $$ ',
		);
		const at = (part: string): number => text.indexOf(part) + '\\tag{'.length;
		expect(numbering(text).changes).toEqual([
			{ from: at('\\tag{4}'), to: at('\\tag{4}') + 1, insert: '1.1' },
			{ from: at('\\tag{5}'), to: at('\\tag{5}') + 1, insert: '1.2' },
			{ from: at('\\tag{1.2}') + 2, to: at('\\tag{1.2}') + 3, insert: '3' },
		]);
	});

	it('leaves alone what stays, so a cursor in it keeps its place', () => {
		const text = note('$$', '\\begin{align*}', 'a &= b \\tag{} \\\\', 'c &= d', '\\end{align*}', '$$');
		const end = text.indexOf('c &= d') + 'c &= d'.length;
		expect(numbering(text).changes).toEqual([
			{ from: text.indexOf(' \\tag{}'), to: text.indexOf(' \\tag{}') + 1, insert: '\n' },
			{ from: text.indexOf('{}') + 1, to: text.indexOf('{}') + 1, insert: '1' },
			{ from: end, to: end, insert: '\n\\tag{2}' },
		]);
		expect(numbering('$$x$$').changes).toEqual([
			{ from: 2, to: 2, insert: '\n' },
			{ from: 3, to: 3, insert: '\n\\tag{1}\n' },
		]);
	});

	it('changes nothing in a note that is numbered', () => {
		const text = number('# A\n$$x$$\n> $$\n> \\begin{align*}\n> a \\\\\n> b\n> \\end{align*}\n> $$\n- $$y$$');
		expect(numbering(text).changes).toEqual([]);
		expect(numbering(text).count).toBe(3);
	});
});

describe('numberNote: report', () => {
	it('tells the old labels and their numbers', () => {
		const result = numbering('$$x \\tag{2}$$\n$$y \\tag{1}$$\n$$z$$\n$$w \\tag{A}$$');
		expect([...result.renamed]).toEqual([
			['2', '1'],
			['1', '2'],
			['A', '4'],
		]);
		expect(result.count).toBe(4);
	});

	it('counts formulas, not tags', () => {
		expect(numbering('$$\n\\begin{align*}\na \\tag{1} \\\\\nb \\tag{2}\n\\end{align*}\n$$\n$$y \\notag$$').count).toBe(1);
	});

	it('follows the first of two formulas with the same label', () => {
		const result = numbering('$$x \\tag{1.2}$$\n$$y \\tag{1.2}$$\n$$z \\tag{1.2}$$');
		expect([...result.renamed]).toEqual([['1.2', '1']]);
		expect(result.repeated).toEqual(['1.2']);
	});

	it('tells the lines of formulas that share a line with text', () => {
		expect(numbering('a\ntext $$x$$\n$$y$$\n| $$z$$ |').shared).toEqual([2, 4]);
	});

	it('numbers nothing in a note with a `$$` that is never closed', () => {
		expect(numberNote('$$x$$\n\n$$\ny', HEADINGS)).toEqual({ unclosed: 3 });
	});
});
