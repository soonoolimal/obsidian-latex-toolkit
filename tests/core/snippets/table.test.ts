import { describe, expect, it } from 'vitest';
import { tables } from '../../snippets';

describe('buildTables', () => {
	it('gives the results of names and aliases', () => {
		expect(tables.inline.resultOf('alpha')).toBe('\\alpha');
		expect(tables.inline.resultOf('inn')).toBe('\\in');
		expect(tables.inline.resultOf('given')).toBe('\\mid');
	});

	it('leaves names alone that the engine does not handle yet', () => {
		expect(tables.block.names.has('frac')).toBe(true);
		expect(tables.block.resultOf('frac')).toBeNull();
		expect(tables.block.resultOf('nothing')).toBeNull();
	});

	it('has the names of block environments in block formulas only', () => {
		expect(tables.block.names.has('teq')).toBe(true);
		expect(tables.inline.names.has('teq')).toBe(false);
		expect(tables.inline.names.has('bmat')).toBe(true);
	});

	it('leaves out text names, selection keys and Tab expansions', () => {
		expect(tables.block.names.has('mk')).toBe(false);
		expect(tables.block.names.has('U')).toBe(false);
		expect(tables.block.names.get('sum')?.group).toBe('math.names');
	});

	it('lists the names that hold a space', () => {
		expect(tables.block.withSpace).toEqual([',  ']);
	});
});
