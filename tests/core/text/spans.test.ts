import { describe, expect, it } from 'vitest';
import { nextLabel, openSpans } from '../../../src/core/text/spans';

describe('openSpans', () => {
	it('lists the spans that are not closed yet, the outermost first', () => {
		expect(openSpans('a <span class="x y">b <span style="color: red;">c')).toEqual([
			{ classes: ['x', 'y'], start: 20 },
			{ classes: [''], start: 48 },
		]);
		expect(openSpans("<span id='a' class='x'>b</span> c")).toEqual([]);
		expect(openSpans('</span> a')).toEqual([]);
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
