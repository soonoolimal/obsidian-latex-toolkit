import { describe, expect, it } from 'vitest';
import { cut } from '../../../src/core/engine/cut';
import { data, tables } from '../../snippets';

const pieces = (typed: string, literal = 0): string =>
	cut(typed, tables.block, literal).map((piece) => piece.typed).join('|');

/** Collected while snippets.js was written. */
const CASES = `
	exists cdots tanh approxeq subseteq simeq inf sin|theta iint iiint cdot|sum i|neq x|inn|t dagger
	x|inn p|inn s|inn X|inn P|inn x|ii p|ii X|ii P|ii epsilon upsilon partial propto mapsto setminus infty
	x|inv p|inv X|inv P|inv A|inv xi|inn pi|inn psi|i phi|i chi|i pi|tt theta|inn theta|tt x|tt s|gg x|gg
	a|tt|n x|star pi|star x|top Sigma|inv x|inf coloneqq if|f because notin x|notin argmax sin|t eta|u xi|m x|if P|if
	V|pi|star x|simm|p s|simm pi|simm x|ii|j ell|simm|pi varepsilon varphi x|inn|RR hat|theta min|t max|tt
	grad|theta sum|ii int|t leq|q case|n
`
	.trim()
	.split(/\s+/);

describe('cut', () => {
	it.each(CASES)('cuts %s', (expected) => {
		expect(pieces(expected.replaceAll('|', ''))).toBe(expected);
	});

	it('reads every name of snippets.js as one piece', () => {
		const names = [...tables.block.names.keys()];
		expect(names.filter((name) => cut(name, tables.block).length !== 1)).toEqual([]);
	});

	it('cuts again as letters are added', () => {
		const steps = [...'coloneqq'].map((_, index) => pieces('coloneqq'.slice(0, index + 1)));
		expect(steps.slice(3)).toEqual(['c|o|l|o', 'colon', 'colon|e', 'colon|e|q', 'coloneqq']);
	});

	it.each([
		['\\alphaxi', '\\alphaxi'],
		['\\alpha+xi', '\\alpha|+|xi'],
		['x\\\\xi', 'x|\\\\|xi'],
		['alpha\\', 'alpha|\\'],
		['\\left|x\\right|', '\\left||x|\\right|'],
		['\\leftarrow|', '\\leftarrow||'],
	])('keeps commands that were typed with a backslash: %s', (typed, expected) => {
		expect(pieces(typed)).toBe(expected);
	});

	it.each([
		['xij', 2, 'x|i|j'],
		['alpha', 4, 'alpha'],
		['xinn', 2, 'x|inn'],
		['xixi', 2, 'x|i|xi'],
	])('leaves letters alone that were already there: %s after %i', (typed, literal, expected) => {
		expect(pieces(typed, literal)).toBe(expected);
	});

	it('tells names from letters', () => {
		expect(cut('xinn\\,', tables.inline)).toEqual([
			{ typed: 'x', kind: 'letter' },
			{ typed: 'inn', kind: 'name' },
			{ typed: '\\,', kind: 'command' },
		]);
	});

	it('is fast when many cuts are equally good', () => {
		const start = performance.now();
		cut('xinn'.repeat(200), tables.block);
		expect(performance.now() - start).toBeLessThan(200);
	});

	it('honours the split pairs of the file', () => {
		for (const [left, right] of data.split) expect(pieces(left + right)).toBe(`${left}|${right}`);
	});
});
