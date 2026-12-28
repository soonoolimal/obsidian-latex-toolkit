import { describe, expect, it } from 'vitest';
import { applyChanges, numberNote, type Numbering } from '../../../src/core/equations/number';

function numbering(text: string): Numbering {
	const result = numberNote(text);
	if ('unclosed' in result) throw new Error(`unclosed on line ${result.unclosed}`);
	return result;
}

function number(text: string): string {
	return applyChanges(text, numbering(text).changes);
}

/** The numbers of a note whose formulas are all `$$x$$`. */
function numbers(text: string): string[] {
	return [...number(text).matchAll(/\\tag\{([^}]*)\}/g)].map((match) => match[1] ?? '');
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
	const count = (text: string): string[] => {
		const result = numberNote(text, false);
		const changes = 'unclosed' in result ? [] : result.changes;
		return [...applyChanges(text, changes).matchAll(/\\tag\{([^}]*)\}/g)].map((match) => match[1] ?? '');
	};

	it.each([
		['$$x$$\n# A\n$$x$$\n## B\n$$x$$\n# C\n$$x$$', ['1', '2', '3', '4']],
		['# A\n$$\n\\begin{align*}\na \\tag{2.1} \\\\\nb\n\\end{align*}\n$$\n$$x$$', ['1', '2', '3']],
		['# A\n$$\nx\n\\notag\n$$\n## B\n$$x \\tag{1.1.1}$$', ['1']],
	])('counts through the note in %j', (text, expected) => {
		expect(count(text)).toEqual(expected);
	});

	it('tells the numbers that the headings gave before', () => {
		const result = numberNote('# A\n$$x \\tag{1.1}$$\n$$y \\tag{1.2}$$', false);
		expect('renamed' in result && [...result.renamed]).toEqual([
			['1.1', '1'],
			['1.2', '2'],
		]);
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
		expect(numberNote('$$x$$\n\n$$\ny')).toEqual({ unclosed: 3 });
	});
});
