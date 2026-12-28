import { describe, expect, it } from 'vitest';
import { annotationExamples, annotationPrefix } from '../../../src/core/engine/annotation';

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
	])('adds nothing where the note can stand: %s, %j', (environment, row) => {
		expect(prefix(environment, row)).toBe('');
	});

	it('uses no columns inside braces', () => {
		expect(prefix('align*', 'x_{a', 1)).toBe('\\qquad');
	});
});

describe('annotationExamples', () => {
	it('shows each kind of place', () => {
		expect(annotationExamples().map(([, result]) => result)).toEqual([
			'x &&\\text{if }',
			'&\\qquad\\text{if }',
			'x &\\text{if }',
			'x \\qquad\\text{if }',
		]);
	});
});
