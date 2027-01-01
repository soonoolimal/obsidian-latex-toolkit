import { describe, expect, it } from 'vitest';
import { cellsOf, needsSpace, type Cells } from '../../../src/core/engine/space';

describe('needsSpace', () => {
	it.each<[string, string, Cells, boolean]>([
		// A command and a letter.
		['\\alpha', 'x', null, true],
		['\\alpha', '\\beta', null, false],
		['\\alpha', '1', null, false],
		['\\alpha', '+', null, false],
		['\\{', 'x', null, false],
		['\\\\alpha', 'x', null, false],
		['x', '\\alpha', null, false],
		['', '\\alpha', null, false],
		// `\ ` is a command that ends with its space.
		[',\\ ', '\\alpha', null, false],
		[',\\ ', 'y', null, false],
		// After `&`.
		['a &', 'b', 'matrix', true],
		['a &', '\\alpha', 'matrix', true],
		['a &', 'b', 'aligned', false],
		['a \\&', 'b', 'matrix', false],
		['1 & -', '1', 'matrix', false],
		// After `&` and an operator.
		['x &=', 'y', 'aligned', true],
		['x &=  ', '\\alpha', 'aligned', true],
		['x &\\leq', '\\alpha', 'aligned', true],
		['x &\\not\\in', '\\alpha', 'aligned', true],
		['&+', 'y', 'aligned', true],
		['&=', '-', 'aligned', true],
		['&= -', '\\alpha', 'aligned', false],
		['&:', '=', 'aligned', false],
		['&:=', 'y', 'aligned', true],
		['x =', 'y', 'aligned', false],
		['&x =', 'y', 'aligned', false],
		['&\\overset{(a)}{=}', 'y', 'aligned', true],
		['&\\overset{\\text{(a)}}{\\leq}', '\\alpha', 'aligned', true],
		['&\\overset{(a)}{x}', '\\alpha', 'aligned', false],
		// A brace that nothing opened.
		['&=}', 'y', 'aligned', false],
		['&\\qquad', '\\text{where }', 'aligned', false],
		// Before layout commands.
		['x', '&', 'aligned', true],
		['x', '&', null, false],
		['x', '\\\\', 'aligned', true],
		['x', '\\qquad', null, true],
		['x', '\\tag', null, true],
		['x', '\\notag', null, true],
		['', '\\tag', null, false],
		['  ', '\\tag', null, false],
		['\\Leftrightarrow\\;', '&', 'aligned', false],
		['x \\\\', '&', 'aligned', false],
		['x \\\\[0.5em]', '&', 'aligned', false],
		['\\begin{align*}', '&', 'aligned', false],
		['\\begin{array}{cc}', '&', 'matrix', false],
		['x &', '&', 'aligned', false],
		['a &', '&', 'matrix', true],
		// No formula stands behind an opening bracket.
		['(', '\\qquad', null, false],
		['\\left(', '\\qquad', null, false],
		['\\{', '\\\\', 'aligned', false],
		['x(', '&', 'aligned', false],
		['\\langle', '&', 'aligned', false],
		['\\left.', '\\qquad', null, false],
		['f(x)', '\\qquad', null, true],
		['\\right)', '&', 'aligned', true],
		// The gap of a row belongs to its `\\` only right behind it.
		['x \\\\ [a]', '&', 'aligned', true],
		['x \\\\[a]', '&', 'aligned', true],
		['x,\\ ', '\\\\', 'aligned', false],
	])('between %j and %j in %s: %s', (left, right, cells, expected) => {
		expect(needsSpace(left, right, cells)).toBe(expected);
	});
});

describe('cellsOf', () => {
	it.each<[string | null, Cells]>([
		[null, null],
		['bmatrix', 'matrix'],
		['matrix*', 'matrix'],
		['array', 'matrix'],
		['align*', 'aligned'],
		['cases', 'aligned'],
	])('%s: %s', (environment, expected) => {
		expect(cellsOf(environment)).toBe(expected);
	});
});
