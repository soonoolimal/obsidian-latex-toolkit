import { describe, expect, it } from 'vitest';
import { BLANK_LINE, captionKind, labelsOf, masked, nextLabel, openCaption, PARAGRAPH_END, startsLine } from '../../../src/core/captions/spans';

const CLASSES = { breaks: ['caption', 'note'], items: ['list'] };

/** As long as the text, in the letter that blanks it. */
const x = (text: string): string => 'x'.repeat(text.length);

describe('masked', () => {
	it.each([
		['a `<span>` b', 'a xxxxxxxx b'],
		['a ``x ` y`` b', 'a xxxxxxxxx b'],
		['a $x<y$ b', 'a xxxxx b'],
		['a $x$ and $y$', 'a xxx and xxx'],
		// Two prices are no formula, and neither is a dollar with a backslash.
		['5$ and 6$', '5$ and 6$'],
		['a $x\\$ b', 'a $x\\$ b'],
		['a\n`b\nc`', 'a\n`b\nc`'],
		['a\n$x$\n`c`', 'a\nxxx\nxxx'],
		// A block formula, over several lines and on one.
		['a\n$$\nf (b). g\n$$\nb', `a\n${x('$$')}\n${x('f (b). g')}\n${x('$$')}\nb`],
		['> a $$x <br>\n> y$$ b', `> a ${x('$$x <br>')}\n${x('> y$$')} b`],
		['a $$x <br> y$$ b', `a ${x('$$x <br> y$$')} b`],
		// A link to a note.
		['see [[Proof (a). x]] and [[b|c <br> d]]', `see ${x('[[Proof (a). x]]')} and ${x('[[b|c <br> d]]')}`],
		['[[a\nb]]', '[[a\nb]]'],
	])('blanks code, formulas and links to notes in %j', (text, expected) => {
		expect(masked(text)).toBe(expected);
	});
});

describe('captionKind', () => {
	it.each([
		[' class="caption"', 'break'],
		[" id='a' class='wide note'", 'break'],
		[' class="list"', 'item'],
		// With classes of both kinds it has items, in typing as in the command.
		[' class="caption list"', 'item'],
		[' class="captions"', null],
		[' class=caption', null],
		[' style="color: red;"', null],
		['', null],
	])('reads %j as %j', (attributes, kind) => {
		expect(captionKind(attributes, CLASSES)).toBe(kind);
	});
});

describe('openCaption', () => {
	it('finds the innermost caption that is not closed yet', () => {
		expect(openCaption('<span class="caption">a', CLASSES)).toEqual({ kind: 'break', content: 'a' });
		expect(openCaption('a <span class="wide note">b <span style="color: red;">c</span> d', CLASSES)?.kind).toBe('break');
		expect(openCaption('<span class="list">(a). x.\n(b). y', CLASSES)).toEqual({ kind: 'item', content: '(a). x.\n(b). y' });
		expect(openCaption('<span class="list">a <span class="note">b', CLASSES)?.kind).toBe('break');
		expect(openCaption('<span class="note">a <span class="list">b', CLASSES)?.kind).toBe('item');
		// A span of another kind inside it does not hide it.
		expect(openCaption('<span class="caption">a <span class="h4">b', CLASSES)).toEqual({ kind: 'break', content: 'a <span class="h4">b' });
	});

	it('finds none where it is closed, or is no caption', () => {
		expect(openCaption('<span class="caption">a</span> b', CLASSES)).toBeNull();
		expect(openCaption('<span class="captions">a', CLASSES)).toBeNull();
		expect(openCaption('<div class="caption">a', CLASSES)).toBeNull();
		expect(openCaption('caption', CLASSES)).toBeNull();
		expect(openCaption('</span> a', CLASSES)).toBeNull();
	});

	it('does not take a tag in code or in a formula for one', () => {
		expect(openCaption('`<span class="caption">` a', CLASSES)).toBeNull();
		expect(openCaption('$<span class="caption">$ a', CLASSES)).toBeNull();
		expect(openCaption('<span class="caption">a `</span>` b', CLASSES)?.kind).toBe('break');
	});

	it('gives its content without the formulas and the code', () => {
		expect(openCaption('<span class="list">(a). $(b).$ ` (c). ` x', CLASSES)?.content).toBe('(a). xxxxxx xxxxxxxx x');
	});
});

describe('the line that ends a paragraph', () => {
	it.each([
		['', true],
		[' \t ', true],
		['>', true],
		[' > >\t', true],
		['x', false],
		['> x', false],
		['> <br>', false],
		// Markdown takes only spaces and tabs for nothing.
		['\u00a0', false],
	])('%j: %s', (line, expected) => {
		expect(BLANK_LINE.test(line)).toBe(expected);
	});

	it.each([
		['a\n\nb', 1],
		['a\n> \nb', 1],
		['a\nb\n \t\nc', 3],
		['\n\na', 0],
		// The last line of a text may still go on.
		['a\n', -1],
		['a\n>', -1],
		['a\nb', -1],
		['a\n> b\nc', -1],
	])('is found in %j at %i', (text, expected) => {
		expect(PARAGRAPH_END.exec(text)?.index ?? -1).toBe(expected);
	});
});

describe('startsLine', () => {
	it.each([
		['‸x', true],
		['  ‸x', true],
		['a\n‸x', true],
		['a\n> ‸x', true],
		['a\n>  > \t‸x', true],
		['a‸x', false],
		['a ‸x', false],
		['a\nb ‸x', false],
		['a\n> b > ‸x', false],
	])('at the cursor of %j: %s', (marked, expected) => {
		expect(startsLine(marked.replace('‸', ''), marked.indexOf('‸'))).toBe(expected);
	});
});

describe('labelsOf', () => {
	it.each([
		['(a). x. (b). y.', 'ab'],
		['(a). x (b). y', 'ab'],
		['(a).\nx\n(b).\ny', 'ab'],
		// A reference that ends a sentence, at the end and before the next label.
		['(a). x. (b). the same as (a).', 'ab'],
		['(a). see (b). (c). y.', 'ac'],
		['(a). as in (b).\n(b). y.', 'ab'],
		// With no text behind it, a label starts a line.
		['(a). x.\n(b). ', 'ab'],
		['> (a). x.\n> (b). \n> (c). z', 'abc'],
		['(a). x. (b). ', 'a'],
		['(a). (b). (c).', 'a'],
		['', ''],
		['x (a) y f(b). z (cd). w', ''],
	])('finds in %j the labels %s', (plain, names) => {
		expect(
			labelsOf(plain)
				.map(({ name }) => name)
				.join(''),
		).toBe(names);
	});

	it('gives the place of each from the bracket to the period', () => {
		expect(labelsOf('x (a). y')).toEqual([{ name: 'a', from: 2, to: 6 }]);
	});
});

describe('nextLabel', () => {
	it.each([
		['(a). x', '(b).'],
		['(a). x. (b). y', '(c).'],
		['(a). x.\n> (b). y', '(c).'],
		['(A). x', '(B).'],
		['(1). x', '(2).'],
		['(9). x', '(10).'],
		['(a).', '(b).'],
		['(a). x.\n(b). ', '(c).'],
		// A reference at the end of a sentence is not the last label.
		['(a). the same as (b).', '(b).'],
		['(a). x. (b). the same as (a).', '(c).'],
	])('follows the last label of %s', (text, label) => {
		expect(nextLabel(text)).toBe(label);
	});

	it.each([['x'], ['(a) x'], ['f(a). x'], ['(ab). x'], ['(z). x'], ['(a).x'], ['']])('finds none in %s', (text) => {
		expect(nextLabel(text)).toBeNull();
	});
});
