import { describe, expect, it } from 'vitest';
import { noteFootnotes, renameCitations } from '../../../src/core/equations/citations';
import { applyChanges } from '../../../src/core/equations/number';

const RENAMED = new Map([
	['1.1', '1.2'],
	['1.2', '1.3'],
	['1.3', '1.5'],
	['2.1', '2.1'],
	['A', '3.1'],
]);

/** The note with the citations of its own formulas renamed. */
function rename(text: string, footnotes: string[] | null = null): string {
	const { changes } = renameCitations(text, RENAMED, footnotes && new Set(footnotes));
	return applyChanges(text, changes);
}

describe('renameCitations', () => {
	it.each([
		['see $\\ref{eq:1.1}$.', 'see $\\ref{eq:1.2}$.'],
		['$\\ref{eq:1.1}$ and $\\ref{eq:1.2}$ and $\\ref{eq:1.3}$', '$\\ref{eq:1.2}$ and $\\ref{eq:1.3}$ and $\\ref{eq:1.5}$'],
		['$\\ref{eq:A}$', '$\\ref{eq:3.1}$'],
		['$\\ref{eq: 1.1 }$', '$\\ref{eq: 1.2 }$'],
		['$\\ref{ eq:1.1}$', '$\\ref{ eq:1.2}$'],
		['> $\\ref{eq:1.1}$\n- $\\ref{eq:1.1}$\n| $\\ref{eq:1.1}$ |', '> $\\ref{eq:1.2}$\n- $\\ref{eq:1.2}$\n| $\\ref{eq:1.2}$ |'],
		['%% $\\ref{eq:1.1}$ %%', '%% $\\ref{eq:1.2}$ %%'],
		['by $\\text{(}\\ref{eq:1.1}\\text{)}$', 'by $\\text{(}\\ref{eq:1.2}\\text{)}$'],
	])('gives %j its new numbers', (text, expected) => {
		expect(rename(text)).toBe(expected);
	});

	it.each([
		['$\\ref{eq:1.1,1.3}$', '$\\ref{eq:1.2,1.5}$'],
		['$\\ref{eq:1.1, 9, 1.2}$', '$\\ref{eq:1.2, 9, 1.3}$'],
		['$\\ref{eq:1.1~2}$', '$\\ref{eq:1.2~3}$'],
		['$\\ref{eq:1.1~3}$', '$\\ref{eq:1.2~3, 1.5}$'],
		['$\\ref{eq:1.2~3}$', '$\\ref{eq:1.3, 1.5}$'],
		['$\\ref{eq:2.1, 1.2~3, A}$', '$\\ref{eq:2.1, 1.3, 1.5, 3.1}$'],
	])('renames each number of %j', (text, expected) => {
		expect(rename(text)).toBe(expected);
	});

	it.each([
		'$\\ref{eq:2.1}$ and $\\ref{eq:7.7}$',
		'$\\ref{eq:7.1~3}$',
		'$\\ref{fig:1.1}$ $\\ref{1.1}$ $\\eqref{eq:1.1}$',
		'$\\ref{eq:1.1} \\ref{eq:1.2}$',
		'`$\\ref{eq:1.1}$` and ``a ` $\\ref{eq:1.1}$``',
		'```\n$\\ref{eq:1.1}$\n```',
		'---\na: $\\ref{eq:1.1}$\n---',
		'$$\n\\ref{eq:1.1}\n$$',
		'$ \\ref{eq:1.1}$ and $\\ref{eq:1.1} $',
		'\\$\\ref{eq:1.1}$',
		'$\\ref{eq:1^{1.1}}$ and $\\ref{eq:1^1.1}$',
	])('leaves %j alone', (text) => {
		expect(rename(text)).toBe(text);
	});

	it.each([
		['$\\ref{eq:1^{1.1}}$', '$\\ref{eq:1^{1.2}}$'],
		['$\\ref{eq:1^1.1}$', '$\\ref{eq:1^1.2}$'],
		['$\\ref{eq:a^{1.1}, 2^{1.1}, 1.1}$', '$\\ref{eq:a^{1.2}, 2^{1.1}, 1.1}$'],
		['$\\ref{eq:1^{1.1~3}}$', '$\\ref{eq:1^{1.2~3}, 1^{1.5}}$'],
		['$\\ref{eq:1^{1.1, 1.3}}$', '$\\ref{eq:1^{1.1, 1.3}}$'],
	])('renames the formulas of another note in %j', (text, expected) => {
		expect(rename(text, ['1', 'a'])).toBe(expected);
	});

	it('swaps two numbers at once', () => {
		const swapped = new Map([
			['1', '2'],
			['2', '1'],
		]);
		const text = '$\\ref{eq:1}$ $\\ref{eq:2}$ $\\ref{eq:1, 2}$';
		expect(applyChanges(text, renameCitations(text, swapped, null).changes)).toBe('$\\ref{eq:2}$ $\\ref{eq:1}$ $\\ref{eq:2, 1}$');
	});

	it('tells which labels are cited', () => {
		const { cited, changes } = renameCitations('$\\ref{eq:1.1~2, 7}$ $\\ref{eq:1^{A}}$ $\\ref{eq:2.1}$', RENAMED, null);
		expect([...cited]).toEqual(['1.1', '1.2', '7', '2.1']);
		expect(changes).toHaveLength(1);
	});

	it('keeps the line ends of a file', () => {
		expect(rename('a $\\ref{eq:1.1}$\r\n```\r\n$\\ref{eq:1.1}$\r\n```\r\nb $\\ref{eq:1.2}$\r\n')).toBe(
			'a $\\ref{eq:1.2}$\r\n```\r\n$\\ref{eq:1.1}$\r\n```\r\nb $\\ref{eq:1.3}$\r\n',
		);
	});
});

describe('noteFootnotes', () => {
	it('finds the footnotes that link to a note', () => {
		const text = '[^1]: [[Other note]]\n[^a]:[[folder/Note#Heading|shown]]\n[^2]: text [[Note]]\n[^3]: https://example.com\n```\n[^4]: [[Code]]\n```';
		expect(noteFootnotes(text)).toEqual([
			{ name: '1', link: 'Other note' },
			{ name: 'a', link: 'folder/Note#Heading' },
		]);
	});
});
