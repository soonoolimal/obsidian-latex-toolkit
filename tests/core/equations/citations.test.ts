import { colorOf } from '../../../src/core/settings';
import { describe, expect, it } from 'vitest';
import {
	citationCss,
	citationPieces,
	flashCss,
	citationsOf,
	mayCite,
	missingCitations,
	footnoteLinks,
	noteFootnotes,
	noteLabels,
	openCitation,
	readCitation,
	renameCitations,
} from '../../../src/core/equations/citations';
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
		// A formula that holds something else as well is no citation.
		'by $\\text{(}\\ref{eq:1.1}\\text{)}$',
		'$x = \\ref{eq:1.1}$ and $\\ref{eq:1.1}.$',
		'$\\ref{eq:1.1$ and $\\ref{eq:1.1}}$',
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

	it.each(['$\\ref{eq:7.1 ~ 3}$', '$\\ref{eq:7~7}$', '$\\ref{eq:1^{7.1 ~ 3}, 1^{7~7}, 1^ 2.1}$'])(
		'leaves %j as it is written, since none of its numbers changes',
		(text) => {
			expect(rename(text, text.includes('^') ? ['1'] : null)).toBe(text);
		},
	);

	it('swaps two numbers at once', () => {
		const swapped = new Map([
			['1', '2'],
			['2', '1'],
		]);
		const text = '$\\ref{eq:1}$ $\\ref{eq:2}$ $\\ref{eq:1, 2}$';
		expect(applyChanges(text, renameCitations(text, swapped, null).changes)).toBe('$\\ref{eq:2}$ $\\ref{eq:1}$ $\\ref{eq:2, 1}$');
	});

	it.each([
		['$\\ref{eq:1.1,1.3}$', '$\\ref{eq:1.2, 1.5}$'],
		['$\\ref{eq:1.1,  1.3}$', '$\\ref{eq:1.2, 1.5}$'],
		['$\\ref{ eq: 1.1 , 1.3 }$', '$\\ref{eq:1.2, 1.5}$'],
		['$\\ref{eq:2.1,7.7}$', '$\\ref{eq:2.1, 7.7}$'],
		['$\\ref{eq:1.1 ~ 3}$', '$\\ref{eq:1.2~3, 1.5}$'],
		['$\\ref{eq:7.1 ~ 3,9}$', '$\\ref{eq:7.1~3, 9}$'],
		['$\\ref{eq:b ^ {2.1},1.1}$', '$\\ref{eq:b^{2.1}, 1.2}$'],
		['$\\ref{eq:b^{2.1 , 2.2}}$', '$\\ref{eq:b^{2.1, 2.2}}$'],
		['$\\ref{eq:1.1,}$', '$\\ref{eq:1.2, }$'],
		['$\\ref{eq:}$', '$\\ref{eq:}$'],
		['$\\ref{eq:2.1, 7.7}$', '$\\ref{eq:2.1, 7.7}$'],
		['`$\\ref{eq:7,9}$`', '`$\\ref{eq:7,9}$`'],
		// A formula that starts first holds the backticks: they are no code.
		['$\\ref{eq:1.1,`a , b`}$', '$\\ref{eq:1.2, `a, b`}$'],
		// Two citations with nothing between them.
		['$\\ref{eq:1.1}$$\\ref{eq:1.3,7}$', '$\\ref{eq:1.2}$$\\ref{eq:1.5, 7}$'],
		['$\\$5$ and $\\ref{eq:1.1}$', '$\\$5$ and $\\ref{eq:1.2}$'],
		['$\\ref{fig:1,2}$', '$\\ref{fig:1,2}$'],
	])('with tidy, %j gets one space behind each comma: %j', (text, expected) => {
		const once = applyChanges(text, renameCitations(text, RENAMED, null, true).changes);
		expect(once).toBe(expected);
		expect(renameCitations(once, new Map(), null, true).changes).toEqual([]);
	});

	it('keeps a label without a number at its end out of a range', () => {
		const text = '$\\ref{eq:1.1~3}$';
		const { changes } = renameCitations(text, new Map([['1.2', 'B']]), null);
		expect(applyChanges(text, changes)).toBe('$\\ref{eq:1.1, B, 1.3}$');
	});

	it('tells which labels are cited', () => {
		const { cited, changes } = renameCitations('$\\ref{eq:1.1~2, 7}$ $\\ref{eq:1^{A}}$ $\\ref{eq:2.1}$', RENAMED, null);
		expect([...cited]).toEqual(['1.1', '1.2', '7', '2.1']);
		expect(changes).toHaveLength(1);
	});
});

describe('footnoteLinks', () => {
	it('gives the link of each footnote that names a note, the first of two with one name', () => {
		const links = footnoteLinks('[^b]: [[B]]\n[^b]: [[C]]\n[^t]: text [[D]]\n[^1]: [[folder/E#H|shown]]');
		expect([...links]).toEqual([
			['b', 'B'],
			['1', 'folder/E#H'],
		]);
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

	it('takes a footnote that holds nothing but the link', () => {
		const names = (text: string): string[] => noteFootnotes(text).map(({ name }) => name);
		expect(names('[^a]: [[Note]]  \n[^📘]: [[Note]]\n[^가]: [[Note|shown]]')).toEqual(['a', '📘', '가']);
		// Text behind the link, a second link, an embedded note, a link of another kind.
		expect(names('[^a]: [[Note]] p. 3\n[^b]: [[Note]].\n[^c]: [[Note]] [[Other]]\n[^d]: ![[Note]]\n[^e]: [Note](Note.md)')).toEqual([]);
		expect(names(' [^a]: [[Note]]\n> [^b]: [[Note]]\n[^c d]: [[Note]]\n[^e]: [[]]')).toEqual([]);
	});
});

/** What a citation shows, with the numbers of the note's formulas. */
function show(tex: string, known: string[] | null = null): string | null {
	const numbers = readCitation(tex);
	if (!numbers) return null;
	return `Eq. ${citationPieces(numbers, known && new Set(known)).map(({ text }) => text).join(', ')}`;
}

describe('readCitation', () => {
	it.each([
		['\\ref{eq:1.1}', ['1.1']],
		[' \\ref{ eq: 1.1 } ', ['1.1']],
		['\\ref{eq:1.1, 1.3}', ['1.1', '1.3']],
		['\\ref{eq:1.1,1.3,}', ['1.1', '1.3']],
		['\\ref{eq:1.1~3}', ['1.1', '1.2', '1.3']],
		['\\ref{eq:2, 1.9~11, A}', ['2', '1.9', '1.10', '1.11', 'A']],
		['\\ref{eq:1.3~1}', ['1.3~1']],
		['\\ref{eq:}', []],
		['\\ref{eq:bc^{2.1.3}}', ['bc^2.1.3']],
		['\\ref{eq:1^2.3}', ['1^2.3']],
		['\\ref{eq: bc ^ { 2.1 } , 1.2}', ['bc^2.1', '1.2']],
		['\\ref{eq:1.1, bc^{2.1~3}, a-b^{4}}', ['1.1', 'bc^2.1', 'bc^2.2', 'bc^2.3', 'a-b^4']],
	])('reads %j', (tex, numbers) => {
		expect(readCitation(tex)).toEqual(numbers);
	});

	it.each([
		'x',
		'\\ref{fig:1.1}',
		'\\ref{1.1}',
		'\\eqref{eq:1.1}',
		'\\ref{eq:1.1',
		'(\\ref{eq:1.1})',
		'\\ref{eq:1.1} \\ref{eq:1.2}',
		'\\text{by }\\ref{eq:1.1}',
	])('takes %j for no citation', (tex) => {
		expect(readCitation(tex)).toBeNull();
	});
});

describe('citationPieces', () => {
	it.each([
		['\\ref{eq:1.1}', 'Eq. 1.1'],
		['\\ref{eq:1.1, 1.3}', 'Eq. 1.1, 1.3'],
		['\\ref{eq:1.1, 1.2}', 'Eq. 1.1, 1.2'],
		['\\ref{eq:1.1, 1.2, 1.3}', 'Eq. 1.1-1.3'],
		['\\ref{eq:1.1, 1.2, 1.3, 1.5}', 'Eq. 1.1-1.3, 1.5'],
		['\\ref{eq:1.1~3}', 'Eq. 1.1-1.3'],
		['\\ref{eq:1.1~2}', 'Eq. 1.1, 1.2'],
		['\\ref{eq:1.1, 1.2~4, 2.1}', 'Eq. 1.1-1.4, 2.1'],
		['\\ref{eq:1.9, 1.10, 1.11}', 'Eq. 1.9-1.11'],
		['\\ref{eq:1, 2, 3, 4}', 'Eq. 1-4'],
		['\\ref{eq:1.3, 1.2, 1.1}', 'Eq. 1.3, 1.2, 1.1'],
		['\\ref{eq:1.2, 1.3, 2.1, 2.2, 2.3}', 'Eq. 1.2, 1.3, 2.1-2.3'],
		['\\ref{eq:1.1, 1.1.2, 1.1.3}', 'Eq. 1.1, 1.1.2, 1.1.3'],
		['\\ref{eq:A, B, C}', 'Eq. A, B, C'],
	])('shows %j as %j', (tex, expected) => {
		expect(show(tex)).toBe(expected);
	});

	it.each([
		['\\ref{eq:9.9}', 'Eq. ???'],
		['\\ref{eq:1.1, 9.9}', 'Eq. 1.1, ???'],
		['\\ref{eq:9.9, 1.1}', 'Eq. ???, 1.1'],
		['\\ref{eq:1.1~3}', 'Eq. 1.1, 1.2, ???'],
		['\\ref{eq:1.1, 1.2, 9.9, 2.1, 2.2, 2.3}', 'Eq. 1.1, 1.2, ???, 2.1-2.3'],
		['\\ref{eq:}', 'Eq. ???'],
	])('shows ??? for a number of %j that no formula has', (tex, expected) => {
		expect(show(tex, ['1.1', '1.2', '2.1', '2.2', '2.3'])).toBe(expected);
	});

	it('tells the missing numbers apart', () => {
		expect(citationPieces(['1.1', '9.9'], new Set(['1.1']))).toEqual([
			{ text: '1.1', isMissing: false, isOther: false },
			{ text: '???', isMissing: true, isOther: false },
		]);
	});

	it.each([
		['\\ref{eq:bc^{2.1.3}}', 'Eq. 2.1.3*'],
		['\\ref{eq:1.2, bc^{2.1.3}}', 'Eq. 1.2, 2.1.3*'],
		['\\ref{eq:bc^{2.1.3}, bc^{2.1.4}, bc^{2.1.5}}', 'Eq. 2.1.3-2.1.5*'],
		['\\ref{eq:bc^{2.1.3~5}, 1.2}', 'Eq. 2.1.3-2.1.5*, 1.2'],
		['\\ref{eq:2.1.2, bc^{2.1.3}, bc^{2.1.4}}', 'Eq. 2.1.2, 2.1.3*, 2.1.4*'],
		['\\ref{eq:bc^{2.1.3}, d^{2.1.4}, d^{2.1.5}}', 'Eq. 2.1.3*, 2.1.4*, 2.1.5*'],
		['\\ref{eq:bc^{9}, no^{2.1.3}, 1.2}', 'Eq. ???*, ???*, 1.2'],
	])('shows the numbers of another note in %j without its footnote', (tex, expected) => {
		const known = new Set(['1.2', '2.1.2', 'bc^2.1.3', 'bc^2.1.4', 'bc^2.1.5', 'd^2.1.4', 'd^2.1.5']);
		const pieces = citationPieces(readCitation(tex) ?? [], known);
		expect(`Eq. ${pieces.map(({ text, isOther }) => text + (isOther ? '*' : '')).join(', ')}`).toBe(expected);
	});
});

describe('noteLabels', () => {
	it('lists the number of every tag', () => {
		const note = [
			'# A',
			'$$',
			'\\begin{align*}',
			'a &= b',
			'\\tag{1.1} \\\\',
			'&= c',
			'\\tag*{1.2}',
			'\\end{align*}',
			'$$',
			'> $$',
			'> x',
			'> \\tag{1.3}',
			'> $$',
			'text $$y \\tag{1.4}$$ 50% of \\tag{no}',
			'$$z \\tag 7$$',
		].join('\n');
		expect([...noteLabels(note)]).toEqual(['1.1', '1.2', '1.3', '1.4', '7']);
	});

	it('leaves out what is no formula of the note', () => {
		const note = ['---', 'a: $$x \\tag{1}$$', '---', '```', '$$', 'x \\tag{2}', '$$', '```', '%%', '$$', 'x \\tag{3}', '$$', '%%', '$x \\tag{4}$', '$$', 'x', '\\tag{}', '$$'].join('\n');
		expect([...noteLabels(note)]).toEqual([]);
	});
});

describe('missingCitations', () => {
	it('gives the lines of the citations without a formula', () => {
		const note = [
			'$\\ref{eq:1}$ and $\\ref{eq:2}$',
			'$\\ref{eq:1, 3}$',
			'`$\\ref{eq:9}$`',
			'$$',
			'x',
			'\\tag{1}',
			'$$',
			'> see $\\ref{eq:1~2}$ and $\\ref{eq:1^{9}}$',
			'$x$ $\\ref{fig:9}$',
		].join('\n');
		expect(missingCitations(note)).toEqual([1, 2, 8]);
		expect(missingCitations('$\\ref{eq:1^{9}}$ $\\ref{eq:bc^{2}, bc^{3}}$')).toEqual([]);
		expect(missingCitations('$\\ref{eq:1^{9}, 5}$')).toEqual([1]);
	});

	it('finds nothing in a note whose citations all have their formula', () => {
		expect(missingCitations('---\na: 1\n---\n$\\ref{eq:1}$\n$$\nx\n\\tag{1}\n$$')).toEqual([]);
	});
});

describe('citationsOf', () => {
	it('gives the lines of the citations that name one of the numbers', () => {
		const note = ['$\\ref{eq:1}$ and $\\ref{eq:2}$', '$\\ref{eq:3, 4}$', '`$\\ref{eq:2}$`', '$\\ref{eq:1~3}$', '$\\ref{eq:1^{2}}$', '$x = \\ref{eq:2}$'].join('\n');
		expect(citationsOf(note, new Set(['2']))).toEqual([1, 4]);
		expect(citationsOf(note, new Set(['4', '9']))).toEqual([2]);
		expect(citationsOf(note, new Set())).toEqual([]);
	});
});

describe('mayCite', () => {
	it('is true for a note with a citation', () => {
		expect(mayCite('see $\\ref{eq:1.1}$')).toBe(true);
		expect(mayCite('see $\\ref{ eq:1.1}$')).toBe(true);
		expect(mayCite('see $\\ref{fig:1.1}$ and $x$')).toBe(false);
	});
});

/** Stands in for the browser, which also takes a colour whose bracket or comment is left open at its end. */
const isCssColor = (color: string): boolean => /^(?:limegreen|green|teal|blue|khaki|gold|red|red \/\*|#[0-9a-f]{6}|rgb\(.*)$/.test(color);
const colorIn =
	(...palette: [string, string][]) =>
	(name: string): string =>
		colorOf(name, new Map(palette), isCssColor);

describe('citationCss', () => {
	const color = colorIn(['green', 'limegreen']);

	it('has no rule for a colour that is left to Obsidian', () => {
		expect(citationCss('', '', '', colorIn())).toBe('span.latex-toolkit-other { color: green; }');
	});

	it('gives the numbers of another note the green of the palette, or the colour that is named', () => {
		expect(citationCss('', '', '', color)).toBe('span.latex-toolkit-other { color: limegreen; }');
		expect(citationCss('', 'teal', '', color)).toBe('span.latex-toolkit-other { color: teal; }');
	});

	it('takes a name of the palette or a CSS colour', () => {
		expect(citationCss('green', 'blue', '#ff0000', color)).toBe(
			'span.latex-toolkit-citation { color: limegreen; }\nspan.latex-toolkit-other { color: blue; }\nspan.latex-toolkit-missing { color: #ff0000; }',
		);
		expect(citationCss('', 'blue', 'rgb(1 2 3)', color)).toContain('span.latex-toolkit-missing { color: rgb(1 2 3); }');
	});

	it('takes a wrong colour for an empty one', () => {
		expect(citationCss('limgreen', 'grean', 'rd', color)).toBe('span.latex-toolkit-other { color: limegreen; }');
	});

	it('writes nothing that reaches beyond its rule', () => {
		expect(citationCss('red; } body { display: none', 'rgb(1, 2, 3', 'red /*', color)).toBe('span.latex-toolkit-other { color: limegreen; }');
	});
});

describe('flashCss', () => {
	const color = colorIn(['green', 'limegreen']);
	const khaki = 'body .latex-toolkit-flash { --latex-toolkit-flash-color: color-mix(in srgb, khaki 40%, transparent); }';

	it('lights up in the default colour when none is named', () => {
		expect(flashCss('', color)).toBe(khaki);
		expect(flashCss('', colorIn(['khaki', 'gold']))).toContain('color-mix(in srgb, gold 40%, transparent)');
	});

	it('makes a name of the palette or a CSS colour translucent', () => {
		expect(flashCss('green', color)).toBe(
			'body .latex-toolkit-flash { --latex-toolkit-flash-color: color-mix(in srgb, limegreen 40%, transparent); }',
		);
		expect(flashCss('#ff0000', color)).toContain('color-mix(in srgb, #ff0000 40%, transparent)');
	});

	it('takes a wrong colour for an empty one', () => {
		expect(flashCss('grean', color)).toBe(khaki);
	});

	it('writes nothing that reaches beyond its rule', () => {
		expect(flashCss('red; } body { display: none', color)).toBe(khaki);
		expect(flashCss('rgb(1, 2, 3', color)).toBe(khaki);
	});
});

describe('openCitation', () => {
	/** The number at `‸` as `[number|typed|others]`. The text is what stands between the dollar signs. */
	function open(marked: string): string | null {
		const tex = marked.replace('‸', '');
		const citation = openCitation(tex, marked.indexOf('‸'));
		return citation && `[${tex.slice(citation.from, citation.to)}|${citation.typed}|${citation.others.join(' ')}]`;
	}

	it.each([
		['\\ref{eq:‸}', '[||]'],
		['\\ref{eq:1.‸}', '[1.|1.|]'],
		['\\ref{eq:1.1‸}', '[1.1|1.1|]'],
		['\\ref{ eq:‸1.1}', '[1.1||]'],
		// Inside a number: all of it is the number, what stands before the cursor was typed.
		['\\ref{eq:1.‸2}', '[1.2|1.|]'],
		// The other numbers, also those of a range.
		['\\ref{eq:1.1, ‸}', '[||1.1]'],
		['\\ref{eq:1.1, 1.‸3, 2.1~3}', '[1.3|1.|1.1 2.1 2.2 2.3]'],
		['\\ref{eq:1.1‸, 1.3}', '[1.1|1.1|1.3]'],
		// The numbers of another note, with and without braces.
		['\\ref{eq:1^{1.1}, ‸}', '[||1^1.1]'],
		['\\ref{eq:bc^{2.1~3}, bc^2.5, ‸}', '[||bc^2.1 bc^2.2 bc^2.3 bc^2.5]'],
		['\\ref{eq:1.1, bc^{2.‸1}}', '[bc^{2.1}|bc^{2.|1.1]'],
		['\\ref{eq:bc^2.‸}', '[bc^2.|bc^2.|]'],
		// In the space before a number, a new one starts.
		['\\ref{eq:1.1,‸ 1.3}', '[||1.1 1.3]'],
		['\\ref{eq:‸ 1.1}', '[||1.1]'],
		// What stands between two commas is one number, whatever it holds.
		['\\ref{eq:1.1,2‸ 1.3}', '[2 1.3|2|1.1]'],
		['\\ref{eq:1.1, b^{2.1, 2.‸}}', '[b^{2.1, 2.}|b^{2.1, 2.|1.1]'],
		// A letter outside the basic plane takes two places.
		['\\ref{eq:𝔸, 1.‸}', '[1.|1.|𝔸]'],
		['\\ref{eq:📘^{2.‸}, 3}', '[📘^{2.}|📘^{2.|3]'],
		// Over more than one line.
		['\\ref{eq:1.1,\n1.‸}', '[1.|1.|1.1]'],
	])('reads %j as %j', (tex, expected) => {
		expect(open(tex)).toBe(expected);
	});

	it.each([
		// Not among the numbers.
		'\\ref{eq:1.1}‸',
		'\\ref{e‸q:1.1}',
		'\\re‸f{eq:1.1}',
		'‸\\ref{eq:1.1}',
		// No citation: another label, nothing in the braces, a brace that nothing closes, something else in the formula.
		'\\ref{fig:‸}',
		'\\ref{‸}',
		'x‸',
		'‸',
		'\\ref{eq:1.1‸',
		'\\ref{eq:bc^{2.‸}',
		'x \\ref{eq:1.‸}',
		'\\ref{eq:1.‸} + 1',
		'\\ref{eq:1.‸}\\ref{eq:2}',
		'\\ref{eq:1}\\ref{eq:2.‸}',
	])('finds no citation at the cursor in %j', (tex) => {
		expect(open(tex)).toBeNull();
	});

	it('never reaches beyond the braces of the citation', () => {
		for (const marked of ['\\ref{eq:1.‸}', '\\ref{eq:‸}', '\\ref{eq:1.1, bc^{2.‸}}', '\\ref{eq:1.1,‸}', ' \\ref{eq:1.‸} ']) {
			const tex = marked.replace('‸', '');
			const citation = openCitation(tex, marked.indexOf('‸'));
			expect(citation && citation.from >= tex.indexOf('eq:') + 3 && citation.to <= tex.lastIndexOf('}')).toBe(true);
		}
	});
});
