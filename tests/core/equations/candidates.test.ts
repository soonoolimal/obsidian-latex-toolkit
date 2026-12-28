import { describe, expect, it } from 'vitest';
import {
	askedFootnotes,
	candidates,
	cited,
	citedFootnotes,
	listCss,
	matching,
	matchingOther,
	writtenNumber,
} from '../../../src/core/equations/candidates';

const note = (...lines: string[]): string => lines.join('\n');

/** The candidates of a note as `number@row/rows`, or as the number alone for a formula as a whole. */
function numbers(text: string): string[] {
	return candidates(text).map(({ label, row, rows }) => (row === null ? label : `${label}@${row}/${rows}`));
}

describe('candidates', () => {
	it('gives the numbers in the order of the note, with the formula without its tags', () => {
		const text = note('$$', 'a = b', '\\tag{1.1}', '$$', 'text', '$$', 'c', '\\tag{1.2}', '$$');
		expect(candidates(text)).toEqual([
			{ label: '1.1', tex: 'a = b', row: null, rows: 0, line: 0 },
			{ label: '1.2', tex: 'c', row: null, rows: 0, line: 5 },
		]);
	});

	it('tells the row of each number in a formula with several', () => {
		const text = note('$$', '\\begin{align*}', 'a &= b', '\\tag{1} \\\\', '&= c \\\\', '&= d', '\\tag{2}', '\\end{align*}', '$$');
		expect(numbers(text)).toEqual(['1@0/3', '2@2/3']);
		expect(candidates(text)[0]?.tex).toBe(note('\\begin{align*}', 'a &= b', '\\\\', '&= c \\\\', '&= d', '\\end{align*}'));
	});

	it('names no row for the only number of a formula', () => {
		expect(numbers(note('$$', '\\begin{align*}', 'a &= b \\\\', '&= c', '\\tag{1}', '\\end{align*}', '$$'))).toEqual(['1']);
	});

	it('names no row for a number behind the environment', () => {
		const text = note('$$', '\\begin{align*}', 'a &= b', '\\tag{1} \\\\', '&= c', '\\end{align*}', '\\tag{2}', '$$');
		expect(numbers(text)).toEqual(['1@0/2', '2']);
	});

	it('counts a tag in the empty row at the end to the row before', () => {
		const text = note('$$', '\\begin{align*}', 'a &= b', '\\tag{1} \\\\', '&= c \\\\', '\\tag{2}', '\\end{align*}', '$$');
		expect(numbers(text)).toEqual(['1@0/2', '2@1/2']);
	});

	it('names no row where all rows share one number', () => {
		expect(numbers(note('$$', '\\begin{multline*}', 'a \\\\', 'b', '\\tag{1}', '\\end{multline*}', '$$'))).toEqual(['1']);
		expect(numbers(note('$$', 'f = \\begin{cases}', '1 \\\\', '2', '\\end{cases}', '\\tag{1}', '$$'))).toEqual(['1']);
	});

	it('takes the first of two formulas with the same number', () => {
		expect(candidates(note('$$', 'a', '\\tag{1}', '$$', '$$', 'b', '\\tag{1}', '$$')).map(({ tex }) => tex)).toEqual(['a']);
	});

	it('leaves out a tag without a number', () => {
		expect(numbers(note('$$', 'a', '\\tag{}', '$$'))).toEqual([]);
	});

	it('reads a formula in a callout and in a list item without their marks', () => {
		expect(candidates(note('> $$', '> a', '> \\tag{1}', '> $$', '- $$', '  b', '  \\tag{2}', '  $$', '$$c \\tag{3}$$'))).toEqual([
			{ label: '1', tex: 'a', row: null, rows: 0, line: 0 },
			{ label: '2', tex: 'b', row: null, rows: 0, line: 4 },
			{ label: '3', tex: 'c', row: null, rows: 0, line: 8 },
		]);
	});

	it('leaves out formulas in comments and code', () => {
		expect(numbers(note('%%', '$$', 'a', '\\tag{1}', '$$', '%%', '```', '$$', 'b', '\\tag{2}', '$$', '```'))).toEqual([]);
	});
});

describe('matching', () => {
	const all = candidates(['1.1', '1.2', '1.1.1', '2'].map((label) => `$$\nx\n\\tag{${label}}\n$$`).join('\n'));
	const labels = (typed: string, others: string[] = []): string[] => matching(all, typed, others).map(({ label }) => label);

	it('keeps the numbers that start with what was typed', () => {
		expect(labels('')).toEqual(['1.1', '1.2', '1.1.1', '2']);
		expect(labels('1.')).toEqual(['1.1', '1.2', '1.1.1']);
		expect(labels('1.1')).toEqual(['1.1', '1.1.1']);
		expect(labels('3')).toEqual([]);
	});

	it('leaves out the numbers that the citation names already', () => {
		expect(labels('1.', ['1.1'])).toEqual(['1.2', '1.1.1']);
	});
});

describe('askedFootnotes', () => {
	const names = ['bc', 'bias', 'critic', '1'];

	it('takes letters for the start of a name', () => {
		expect(askedFootnotes('b', names)).toEqual(['bc', 'bias']);
		expect(askedFootnotes('bc', names)).toEqual(['bc']);
		expect(askedFootnotes('x', names)).toEqual([]);
	});

	it('takes nothing and a digit for a number of the note itself', () => {
		expect(askedFootnotes('', names)).toEqual([]);
		expect(askedFootnotes('1', names)).toEqual([]);
		expect(askedFootnotes('1.2', names)).toEqual([]);
	});

	it('takes what stands before the mark for the whole name', () => {
		expect(askedFootnotes('bc^', names)).toEqual(['bc']);
		expect(askedFootnotes('bc^{2.1', names)).toEqual(['bc']);
		expect(askedFootnotes('b^', names)).toEqual([]);
		expect(askedFootnotes('1^2', names)).toEqual(['1']);
	});
});

describe('matchingOther', () => {
	const all = candidates(['2.1.3', '2.1.4', '2.2', '3'].map((label) => `$$\nx\n\\tag{${label}}\n$$`).join('\n'));
	const note = { footnote: 'bc', title: 'B', candidates: all };
	const labels = (typed: string, others: string[] = []): string[] => matchingOther(note, typed, others).map(({ label }) => label);

	it('gives all formulas while only the footnote is typed', () => {
		expect(labels('b')).toEqual(['2.1.3', '2.1.4', '2.2', '3']);
		expect(labels('bc^')).toEqual(['2.1.3', '2.1.4', '2.2', '3']);
	});

	it('keeps the numbers that start with what stands behind the mark, in braces or not', () => {
		expect(labels('bc^2.')).toEqual(['2.1.3', '2.1.4', '2.2']);
		expect(labels('bc^{2.1')).toEqual(['2.1.3', '2.1.4']);
		expect(labels('bc^{2.1.3}')).toEqual(['2.1.3']);
		expect(labels('bc^9')).toEqual([]);
	});

	it('leaves out the numbers that the citation names already', () => {
		expect(labels('bc^', ['bc^2.1.3', '2.2'])).toEqual(['2.1.4', '2.2', '3']);
	});

	it('says which note a candidate is from, and writes it with its footnote', () => {
		const [first] = matchingOther(note, 'bc^', []);
		expect(first?.from).toEqual({ footnote: 'bc', title: 'B' });
		expect(first && writtenNumber(first)).toBe('bc^{2.1.3}');
		expect(all[0] && writtenNumber(all[0])).toBe('2.1.3');
	});
});

describe('listCss', () => {
	const RULE = '.suggestion-container:has(.latex-toolkit-suggestion)';

	it('lets the list be as wide as its formulas unless a width is given', () => {
		expect(listCss('', '')).toBe(`${RULE} { max-width: none; }`);
		expect(listCss('', '400')).toBe(`${RULE} { max-width: none; max-height: 400px; }`);
	});

	it('sets the width and the largest height', () => {
		expect(listCss('600', ' 400 ')).toBe(`${RULE} { width: 600px; max-width: 600px; max-height: 400px; }`);
	});

	it('writes nothing but a number of pixels', () => {
		expect(listCss('600px', '0')).toBe(`${RULE} { max-width: none; }`);
		expect(listCss('1; } body { display: none', '')).toBe(`${RULE} { max-width: none; }`);
	});
});

describe('cited', () => {
	const all = candidates(note('$$', 'a', '\\tag{1.1}', '$$', '$$', 'b', '\\tag{1.2}', '$$', '$$', 'c', '\\tag{1.3}', '$$'));
	const labels = (numbers: string[]): string[] => cited(all, numbers).map(({ label }) => label);

	it('gives the formulas in the order of the citation', () => {
		expect(labels(['1.3', '1.1'])).toEqual(['1.3', '1.1']);
		expect(cited(all, ['1.2']).map(({ tex, line }) => `${tex}@${line}`)).toEqual(['b@4']);
	});

	it('leaves out a number that no formula has, and a number named again', () => {
		expect(labels(['1.1', '9', '1.1', '1.2'])).toEqual(['1.1', '1.2']);
		expect(labels(['9'])).toEqual([]);
	});

	it('finds the formulas of other notes by their footnote', () => {
		const other = { footnote: 'bc', title: 'B', candidates: candidates(note('$$', 'x', '\\tag{1.1}', '$$', '$$', 'y', '\\tag{2}', '$$')) };
		const found = cited(all, ['1.1', 'bc^1.1', 'bc^9', 'zz^2', 'bc^2', 'bc^1.1'], [other]);
		expect(found.map(({ label, tex, from }) => `${from?.title ?? ''}:${label}:${tex}`)).toEqual([':1.1:a', 'B:1.1:x', 'B:2:y']);
		expect(found[1]?.from).toEqual({ footnote: 'bc', title: 'B' });
		expect(cited(all, ['bc^1.1'])).toEqual([]);
	});
});

describe('citedFootnotes', () => {
	it('names each footnote once, in the order of the citation', () => {
		expect(citedFootnotes(['1.1', 'bc^1.1', 'a^2', 'bc^2'])).toEqual(['bc', 'a']);
		expect(citedFootnotes(['1.1', '1.2'])).toEqual([]);
	});
});
