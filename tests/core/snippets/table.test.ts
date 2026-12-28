import { describe, expect, it } from 'vitest';
import { buildTables } from '../../../src/core/snippets/table';
import { data, tables } from '../../snippets';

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

	it('has a result for every name', () => {
		for (const table of [tables.inline, tables.block]) {
			for (const name of table.names.keys()) expect(table.outputOf(name), name).not.toBeNull();
		}
		expect(tables.block.outputOf('nothing')).toBeNull();
	});

	it('writes matrices on one line in inline formulas', () => {
		const hole = { number: 0, placeholder: '' };
		expect(tables.block.outputOf('pmat')).toMatchObject({ parts: ['\\begin{pmatrix}\n', hole, '\n\\end{pmatrix}'] });
		expect(tables.inline.outputOf('pmat')).toMatchObject({ parts: ['\\begin{pmatrix}', hole, '\\end{pmatrix}'] });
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

	it('leaves out the custom names when they are turned off', () => {
		const { text } = buildTables(data, { custom: false });
		expect(tables.text.find('h4', '')?.name).toBe('h4');
		expect(text.find('h4', '')).toBeNull();
		expect(text.find('mk', '')?.name).toBe('mk');
	});

	it('leaves out single custom names', () => {
		const { text } = buildTables(data, { customOff: ['#### ', 'mk'] });
		expect(text.find('#### ', '')).toBeNull();
		expect(text.find('h4', '')?.name).toBe('h4');
		expect(text.find('mk', '')?.name).toBe('mk');
	});
});
