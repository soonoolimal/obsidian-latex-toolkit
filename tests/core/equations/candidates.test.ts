import { describe, expect, it } from 'vitest';
import { candidates, cited, listCss, matching } from '../../../src/core/equations/candidates';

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
});
