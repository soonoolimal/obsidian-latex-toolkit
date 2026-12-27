import { expect, it } from 'vitest';
import { operatorClass } from '../../../src/core/tex/classes';

it.each([
	['=', 'relation'],
	[':', 'relation'],
	['\\leq', 'relation'],
	['\\coloneqq', 'relation'],
	['\\mid', 'relation'],
	['+', 'binary'],
	['\\cdot', 'binary'],
	['\\alpha', null],
	['\\sum', null],
	['x', null],
	['leq', null],
])('operatorClass(%s) is %s', (symbol, expected) => {
	expect(operatorClass(symbol)).toBe(expected);
});
