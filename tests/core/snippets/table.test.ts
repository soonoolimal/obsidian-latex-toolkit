import { describe, expect, it } from 'vitest';
import { tables } from '../../snippets';

function text(name: string): string | null {
	const output = tables.inline.outputOf(name);
	return output?.kind === 'text' ? output.text : null;
}

describe('buildTables', () => {
	it('gives the results of names and aliases', () => {
		expect(text('alpha')).toBe('\\alpha');
		expect(text('inn')).toBe('\\in');
		expect(text('given')).toBe('\\mid');
	});

	it('leaves names alone that the engine does not handle yet', () => {
		expect(tables.block.names.has('hat')).toBe(true);
		expect(tables.block.outputOf('hat')).toBeNull();
		expect(tables.block.outputOf('nothing')).toBeNull();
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
