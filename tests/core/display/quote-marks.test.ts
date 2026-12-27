import { describe, expect, it } from 'vitest';
import { mayQuoteFormula, removeQuoteMarks } from '../../../src/core/display/quote-marks';

describe('removeQuoteMarks', () => {
	it.each([
		['\n> \\alpha\\beta\n> ', '\n\\alpha\\beta\n'],
		['\n>\\alpha\n>', '\n\\alpha\n'],
		['\n> x \\\\\n> \n> y\n> ', '\nx \\\\\n\ny\n'],
		['x\n> + y ', 'x\n+ y '],
		['\n> > x\n> > ', '\nx\n'],
	])('takes away the marks of a callout: %j', (tex, expected) => {
		expect(removeQuoteMarks(tex)).toBe(expected);
	});

	it('keeps a "greater than" at the start of a line in a callout', () => {
		expect(removeQuoteMarks('\n> x\n> > 0\n> ')).toBe('\nx\n> 0\n');
	});

	it.each(['x > 0', '\nx\n> 0\n', '\n> 0\n', '\\alpha', ''])('leaves other formulas alone: %j', (tex) => {
		expect(removeQuoteMarks(tex)).toBe(tex);
	});
});

describe('mayQuoteFormula', () => {
	it.each(['> [!note]\n> $$\n> x\n> $$', '- > $$x$$'])('finds a block formula in %j', (note) => {
		expect(mayQuoteFormula(note)).toBe(true);
	});

	it.each(['$$\nx > 0\n$$', '> text\n\n$$x$$', '> $x$'])('leaves %j alone', (note) => {
		expect(mayQuoteFormula(note)).toBe(false);
	});
});
