import { describe, expect, it } from 'vitest';
import { nextLineStart, quoteDepth, quotePrefixLength } from '../../../src/core/text/lines';

describe('quote marks', () => {
	it('counts them', () => {
		expect(quoteDepth('$$')).toBe(0);
		expect(quoteDepth('> $$')).toBe(1);
		expect(quoteDepth('> > $$')).toBe(2);
	});

	it('takes at most as many as the formula has', () => {
		expect(quotePrefixLength('> \\alpha', 1)).toBe(2);
		expect(quotePrefixLength('>\\alpha', 1)).toBe(1);
		expect(quotePrefixLength('> > x', 1)).toBe(2);
		expect(quotePrefixLength('> x', 0)).toBe(0);
		expect(quotePrefixLength('x', 1)).toBe(0);
	});
});

describe('nextLineStart', () => {
	it.each([
		['x', ''],
		['> x', '> '],
		['- x', '  '],
		['\t12. x', '\t    '],
		['> - x', '>   '],
		['-x', ''],
	])('of %j is %j', (line, expected) => {
		expect(nextLineStart(line)).toBe(expected);
	});
});
