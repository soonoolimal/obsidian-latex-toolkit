import { describe, expect, it } from 'vitest';
import { inlineEnd, inlines, withoutInlines } from '../../../src/core/text/inline';

/** The line with `c` under its code and `f` under its formulas. */
function kinds(line: string): string {
	const marks = [...line].map(() => '.');
	for (const { kind, from, to } of inlines(line)) marks.fill(kind === 'code' ? 'c' : 'f', from, to);
	return marks.join('');
}

describe('inlines', () => {
	it.each([
		['a `b` c', '..ccc..'],
		['a $x$ c', '..fff..'],
		['``a ` b`` c', 'ccccccccc..'],
		// Whichever starts first holds what follows.
		['`$x$` $y$', 'ccccc.fff'],
		['$a `b$ c`', 'ffffff...'],
		// Marks that nothing closes are plain text, and so is the whole run of backticks.
		['a ` b', '.....'],
		['``a` b', '......'],
		['a $x b', '......'],
		// A formula starts and ends without a space.
		['$5 and $6', '.........'],
		['$ x$ $x $', '.........'],
		['5$ and $x$', '.......fff'],
		// A backslash makes plain text of what follows it, also in a formula.
		['\\$x$', '....'],
		['\\`x`', '....'],
		['$\\$5$', 'fffff'],
		['$a\\$', '....'],
		['$a\\\\$', 'fffff'],
		// `$$` is the mark of a block formula.
		['$$x$$', '.....'],
		['$$', '..'],
		['$a$$b$', 'ffffff'],
		['$a$$$b$$', 'fff.....'],
		['', ''],
	])('reads %j', (line, expected) => {
		expect(kinds(line)).toBe(expected);
	});

	it('tells the two formulas of `$a$$b$` apart', () => {
		expect(inlines('$a$$b$')).toEqual([
			{ kind: 'formula', from: 0, to: 3 },
			{ kind: 'formula', from: 3, to: 6 },
		]);
	});
});

describe('withoutInlines', () => {
	it('keeps the length of the line', () => {
		expect(withoutInlines('a `<b>` and $x<y$ c')).toBe('a xxxxx and xxxxx c');
	});
});

describe('inlineEnd', () => {
	it.each([
		['a `b` c', 0, 1],
		['a `b` c', 2, 5],
		['a ``b c', 2, 4],
		['a $x$ c', 2, 5],
		['a $ x c', 2, 3],
		['a \\$ c', 2, 4],
		['a $$ c', 2, 4],
		['a \\', 2, 3],
	])('in %j, what starts at %i ends at %i', (line, column, end) => {
		expect(inlineEnd(line, column)).toBe(end);
	});
});
