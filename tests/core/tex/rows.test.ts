import { describe, expect, it } from 'vitest';
import { rowAbove, type RowAbove } from '../../../src/core/tex/rows';

/** `‸` marks where the row above should start. The source ends where the cursor is. */
function above(text: string, depth = 0): RowAbove | null {
	return rowAbove(text.replace('‸', ''), depth);
}

describe('rowAbove', () => {
	it.each([
		['\\begin{align*}\n‸x, \\\\\n', 0],
		['\\begin{align*}\n‸x &= y \\\\\n', 1],
		['\\begin{align*}\n‸&x \\\\\n', 1],
		['\\begin{align*}\na &= b \\\\\n‸c \\\\\n', 0],
		['\\begin{align*}\n‸x \\\\[0.5em]\n', 0],
		['\\begin{align*}‸x \\\\', 0],
		['\\begin{align*}\n‸x\n+ y, \\\\\n', 0],
		['\\begin{align*}\n\n  ‸x \\\\\n', 0],
		['\\begin{alignat}{2}\n‸x \\\\\n', 0],
		['\\begin{alignat}{2}‸x &= y \\\\*\n', 1],
		['\\begin{align*}\na \\\\ ‸[b] \\\\\n', 0],
	])('finds the start and the cells of the row above in %j', (text, cells) => {
		expect(above(text)).toEqual({ start: text.indexOf('‸'), cells });
	});

	it('does not count the cells of an environment inside the row', () => {
		const text = '\\begin{align*}\n‸\\begin{cases} a & b \\\\ c & d \\end{cases} \\\\\n';
		expect(above(text)).toEqual({ start: text.indexOf('‸'), cells: 0 });
	});

	it('skips the marks of a callout', () => {
		const text = '> \\begin{align*}\n> ‸x, \\\\\n> ';
		expect(above(text, 1)).toEqual({ start: text.indexOf('‸'), cells: 0 });
		const nested = '\\begin{align*}\n> > ‸x, \\\\\n> > ';
		expect(above(nested, 2)).toEqual({ start: nested.indexOf('‸'), cells: 0 });
	});

	it.each([
		'\\begin{align*}\n',
		'\\begin{align*}\nx',
		'x \\\\\n',
		'\\begin{align*}\n \\\\\n',
		'\\begin{align*}\nx \\\\\n\\begin{cases}\n',
		'\\begin{align*}\n\\frac{a \\\\ b',
	])('finds none in %j', (text) => {
		expect(above(text)).toBeNull();
	});
});
