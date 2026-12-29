import { describe, expect, it } from 'vitest';
import { captionKind, masked, nextLabel, openCaption } from '../../../src/core/text/spans';

const CLASSES = { breaks: ['caption', 'note'], items: ['list'] };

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
	])('blanks code and formulas in %j', (text, expected) => {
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

describe('nextLabel', () => {
	it.each([
		['(a). x', '(b).'],
		['(a). x. (b). y', '(c).'],
		['(a). x.\n> (b). y', '(c).'],
		['(A). x', '(B).'],
		['(1). x', '(2).'],
		['(9). x', '(10).'],
		['(a).', '(b).'],
	])('follows the last label of %s', (text, label) => {
		expect(nextLabel(text)).toBe(label);
	});

	it.each([['x'], ['(a) x'], ['f(a). x'], ['(ab). x'], ['(z). x'], ['(a).x'], ['']])('finds none in %s', (text) => {
		expect(nextLabel(text)).toBeNull();
	});
});
