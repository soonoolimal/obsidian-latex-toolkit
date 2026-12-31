import { describe, expect, it } from 'vitest';
import { annotationPrefix, opensRow } from '../../../src/core/engine/annotation';

function prefix(environment: string | null, row: string, braceDepth = 0): string {
	return annotationPrefix({ environment, row, braceDepth, cellsBefore: row.split('&').length - 1 });
}

describe('annotationPrefix', () => {
	it.each([
		['align*', 'x &= y ', '&&'],
		['align*', 'x', '&&'],
		['aligned', '&= y\n+ z', '&&'],
		['cases', 'x ', '&'],
	])('goes to the column for notes: %s, %j', (environment, row, expected) => {
		expect(prefix(environment, row)).toBe(expected);
	});

	it.each([
		[null, 'x = y '],
		['gather*', 'x'],
		['cases', 'x & y'],
		['align*', 'x &= y &&\\text{where }z'],
		['split', 'x &= y'],
		['bmatrix', 'x'],
		[null, 'f(x)'],
		[null, '\\left(x\\right)'],
		[null, 'x\\}'],
	])('leaves a gap where there is no such column: %s, %j', (environment, row) => {
		expect(prefix(environment, row)).toBe('\\qquad');
	});

	it('indents a new row of align', () => {
		expect(prefix('align*', '\n')).toBe('&\\qquad');
		expect(prefix('align*', '\n&')).toBe('\\qquad');
		expect(prefix('align*', '\n&\\qquad')).toBe('');
	});

	it.each([
		[null, ''],
		['cases', '\n'],
		['cases', 'x &'],
		['align*', 'x &= y &&'],
		[null, 'x \\qquad'],
		[null, '\\{'],
		[null, '\\underbrace{x}_{'],
		[null, 'f('],
		[null, '\\langle'],
		[null, '\\left('],
		[null, '\\left.'],
		[null, '\\bigl['],
		[null, 'x,\\ '],
		['align*', 'x &= \\left('],
	])('adds nothing where the note can stand: %s, %j', (environment, row) => {
		expect(prefix(environment, row)).toBe('');
	});

	it('uses no columns inside braces', () => {
		expect(prefix('align*', 'x_{a', 1)).toBe('\\qquad');
	});
});

describe('opensRow', () => {
	const opens = (environment: string | null, row: string, braceDepth = 0): boolean =>
		opensRow({ environment, row, braceDepth, cellsBefore: row.split('&').length - 1 });

	it('holds at the start of a row of align and its variants', () => {
		expect(opens('align*', '')).toBe(true);
		expect(opens('aligned', '\n  ')).toBe(true);
		expect(opens('flalign', '\n')).toBe(true);
	});

	it.each([
		['align*', 'x', 0],
		['align*', '&', 0],
		['align*', '', 1],
		['cases', '', 0],
		['gather*', '', 0],
		[null, '', 0],
	])('does not hold in %s after %j at depth %i', (environment, row, braceDepth) => {
		expect(opens(environment, row, braceDepth)).toBe(false);
	});
});
