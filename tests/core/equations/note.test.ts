import { describe, expect, it } from 'vitest';
import { formulaTex, readNote } from '../../../src/core/equations/note';

/** The formulas of a note as `first line-last line`, with `!` for those that share a line with text. */
function formulas(text: string): string[] {
	return readNote(text).parts.flatMap((part) =>
		part.kind === 'formula' ? [`${part.firstLine}-${part.lastLine}${part.isAlone ? '' : '!'}`] : [],
	);
}

function headings(text: string): number[] {
	return readNote(text).parts.flatMap((part) => (part.kind === 'heading' ? [part.level] : []));
}

describe('readNote', () => {
	it.each([
		['$$\nx\n$$', ['0-2']],
		['$$x$$', ['0-0']],
		['a\n\n$$x$$\n\n$$\ny\n$$', ['2-2', '4-6']],
		['$$a\n+ b$$', ['0-1']],
		['> $$\n> x\n> $$', ['0-2']],
		['> > $$x$$', ['0-0']],
		['- $$x$$', ['0-0']],
		['1. $$\n   x\n   $$', ['0-2']],
		['- a\n\t- $$\n\t  x\n\t  $$', ['1-3']],
		['$$\na \\\\$$', ['0-1']],
	])('finds the formulas of %j', (text, expected) => {
		expect(formulas(text)).toEqual(expected);
	});

	it.each([
		['text $$x$$ more', ['0-0!']],
		['where $$\nx\n$$', ['0-2!']],
		['$$\nx\n$$ and more', ['0-2!']],
		['$$x$$ $$y$$', ['0-0!', '0-0!']],
		['| a | $$x$$ |', ['0-0!']],
		['- [ ] $$x$$', ['0-0!']],
	])('marks the formulas of %j that share a line with text', (text, expected) => {
		expect(formulas(text)).toEqual(expected);
	});

	it.each([
		['```\n$$x$$\n```\n$$y$$', ['3-3']],
		['~~~\n$$x$$\n~~~\n$$y$$', ['3-3']],
		['````\n```\n$$x$$\n```\n````\n$$y$$', ['5-5']],
		['> ```\n> $$x$$\n> ```\n> $$y$$', ['3-3']],
		['```js\n$$x$$\n``` not the end\n$$y$$\n```\n$$z$$', ['5-5']],
		['a `$$` b\n$$y$$', ['1-1']],
		['a ``$$ ` $$`` b\n$$y$$', ['1-1']],
		['\\$\\$ not a formula\n$$y$$', ['1-1']],
		['%%\n$$x$$\n%%\n$$y$$', ['3-3']],
		['%% $$x$$ %%\n$$y$$', ['1-1']],
		['a %% b %% c\n$$y$$', ['1-1']],
		['$$y$$\n%% open\n$$x$$', ['0-0']],
		['<!--\n$$x$$\n-->\n$$y$$', ['3-3']],
		['---\na: $$x$$\n---\n$$y$$', ['3-3']],
		['$a$$b$\n$$y$$', ['1-1']],
		['costs $5 and\n$$y$$', ['1-1']],
		['$x$ and $y$\n$$y$$', ['1-1']],
	])('skips what is not a formula in %j', (text, expected) => {
		expect(formulas(text)).toEqual(expected);
	});

	it('takes `%%` and backticks inside a formula as its text', () => {
		expect(formulas('$$\na %% b\n```\n$$\n$$y$$')).toEqual(['0-3', '4-4']);
	});

	it.each([
		['$$\nx\n\ntext', 0],
		['$$x$$\n\n$$\ny', 2],
		['$$x$$', null],
	])('reports a formula that is never closed in %j', (text, expected) => {
		expect(readNote(text).unclosed).toBe(expected);
	});

	it.each([
		['# A\n## B\n###### C', [1, 2, 6]],
		['  # A', [1]],
		['#', [1]],
		['#tag\n####### seven', []],
		['    # code', []],
		['> # in a callout\n- # in a list', []],
		['```\n# code\n```\n# A', [1]],
		['%%\n# hidden\n%%\n# A', [1]],
		['<!--\n# hidden\n-->\n## A', [2]],
		['$$\n# x\n$$\n# A', [1]],
		['---\n# no: heading\n---\n# A', [1]],
		['---\nnot properties\n# A', [1]],
		['Title\n===\nSub\n---', []],
	])('finds the headings of %j', (text, expected) => {
		expect(headings(text)).toEqual(expected);
	});

	it.each([
		['[^1]:$$x$$'],
		['[^1]: $$x$$'],
		['[^1]:$$\n    x\n    $$'],
		['[^1]: $$\nx\n$$'],
		['[^1]: text\n    $$\n    x\n    $$'],
		['[^1]: text\n\n    $$x$$'],
		['[^note]: text\n\t$$x$$'],
		['[^1]: text\n$$x$$'],
		['[^1]: text $$\na\n$$ more $$\nb\n$$ end'],
	])('leaves out the formulas of the footnote %j', (text) => {
		expect(formulas(text)).toEqual([]);
	});

	it.each([
		['[^1]: text\n\n$$x$$', ['2-2']],
		['[^1]:$$\n    x\n    $$\n\ntext\n\n    $$y$$', ['6-6']],
		['text[^1] $$x$$', ['0-0!']],
	])('finds the formulas after the footnote of %j', (text, expected) => {
		expect(formulas(text)).toEqual(expected);
	});

	it('gives each formula the start of its lines', () => {
		const starts = (text: string): string[] =>
			readNote(text).parts.flatMap((part) => (part.kind === 'formula' ? [part.lineStart] : []));
		expect(starts('$$x$$\n> $$x$$\n> > $$x$$\n- $$x$$\n10. $$x$$\n\t- $$x$$\n> - $$x$$')).toEqual([
			'',
			'> ',
			'> > ',
			'  ',
			'    ',
			'\t  ',
			'>   ',
		]);
	});
});

describe('formulaTex', () => {
	/** The source of each formula of a note. */
	function sources(text: string): string[] {
		const { lines, parts } = readNote(text);
		return parts.flatMap((part) => (part.kind === 'formula' ? [formulaTex(lines, part)] : []));
	}

	it('gives what stands between the dollar signs', () => {
		expect(sources('$$\na\nb\n$$\n$$c$$\n$$ d\ne $$')).toEqual(['a\nb', 'c', 'd\ne']);
	});

	it('leaves out the marks of a callout and the indentation of a list item', () => {
		expect(sources('> $$\n> a\n>   b\n> $$')).toEqual(['a\n  b']);
		expect(sources('> > $$\n> > a\n> > $$')).toEqual(['a']);
		expect(sources('- $$\n  a\n  b\n  $$')).toEqual(['a\nb']);
	});
});
