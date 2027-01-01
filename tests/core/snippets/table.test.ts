import { describe, expect, it } from 'vitest';
import { NOTE_WORDS } from '../../../src/core/settings';
import { buildTables, relationsOf } from '../../../src/core/snippets/table';
import type { SnippetEntry } from '../../../src/core/snippets/validate';
import { data, leadingSymbols, tables } from '../../snippets';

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

	it('marks the names of the leading symbols', () => {
		const { block } = buildTables(data, { leadingSymbols: ['\\Leftrightarrow', '\\because', '\\therefore', '\\nothing'] });
		expect(block.outputOf('<>')).toEqual({ kind: 'leading', command: '\\Leftrightarrow', otherwise: { kind: 'text', text: '\\Leftrightarrow' } });
		expect(block.outputOf('therefore')).toMatchObject({ kind: 'leading', command: '\\therefore' });
		expect(block.outputOf('cause')).toMatchObject({ kind: 'leading', command: '\\because', otherwise: { kind: 'annotation' } });
		expect(block.outputOf('=>')).toEqual({ kind: 'text', text: '\\Rightarrow' });
		// A name that turns into more than the command is not one of them.
		expect(buildTables(data, { leadingSymbols: ['\\frac'] }).block.outputOf('frac')?.kind).toBe('template');
		expect(block.commands.has('\\Leftrightarrow')).toBe(true);
	});

	it('lists the signs that are written with a backslash', () => {
		expect([...tables.inline.escapes]).toEqual(['%']);
		expect([...tables.block.escapes]).toEqual(['%']);
		const alias = (name: string, result: string): SnippetEntry => ({
			name,
			group: 'math.aliases',
			category: null,
			result: { block: result, inline: result },
			line: 0,
		});
		// `\|` is another sign than `|`, and `\and` is no sign at all.
		const entries = [alias('#', '\\#'), alias('|', '\\|'), alias('&', '\\and'), ...data.entries.filter(({ name }) => name !== '%')];
		expect([...buildTables({ ...data, entries }).block.escapes]).toEqual(['#']);
	});

	it('has no leading symbols unless they are given', () => {
		expect(buildTables(data).block.outputOf('<>')).toEqual({ kind: 'text', text: '\\Leftrightarrow' });
	});

	it('builds the same tables whatever the order of the note words and of the leading symbols', () => {
		// The settings screen saves both in the order of their lists, whatever order they were chosen in.
		const one = buildTables(data, { noteWords: ['where', 'if', 'since', 'hence'], leadingSymbols: ['\\Leftrightarrow', '\\because', '\\leq'] });
		const other = buildTables(data, { noteWords: ['hence', 'if', 'since', 'where'], leadingSymbols: ['\\leq', '\\Leftrightarrow', '\\because'] });
		for (const kind of ['inline', 'block'] as const) {
			const names = [...one[kind].names.keys()];
			const beginnings = names.flatMap((name) => Array.from({ length: name.length }, (_, length) => name.slice(0, length + 1)));
			expect([...other[kind].names.keys()].sort()).toEqual([...names].sort());
			expect(names.map((name) => other[kind].outputOf(name))).toEqual(names.map((name) => one[kind].outputOf(name)));
			expect(beginnings.map((letters) => other[kind].isBeginning(letters))).toEqual(beginnings.map((letters) => one[kind].isBeginning(letters)));
			expect(other[kind].withSpace).toEqual(one[kind].withSpace);
			expect(other[kind].longest).toBe(one[kind].longest);
			expect([...other[kind].commands].sort()).toEqual([...one[kind].commands].sort());
		}
		expect(one.block.outputOf('since')).toMatchObject({ kind: 'annotation' });
		expect(one.block.outputOf('leq')).toMatchObject({ kind: 'leading' });
	});

	it('leaves the words that the settings offer for notes to them', () => {
		expect(NOTE_WORDS.filter((word) => buildTables(data).block.names.has(word))).toEqual([]);
	});
});

describe('relationsOf', () => {
	const entry = (name: string, group: string, category: string | null, result = name): SnippetEntry => ({
		name,
		group,
		category,
		result: { block: result, inline: result },
		line: 0,
	});

	it('lists the relations that names stand for', () => {
		const entries = [
			entry('alpha', 'math.names', 'LETTER'),
			entry('leq', 'math.names', 'REL'),
			// Stands before a relation, and is none itself.
			entry('not', 'math.names', 'REL'),
			entry('times', 'math.names', 'BIN'),
			entry('inn', 'math.aliases', null, '\\in'),
			entry('<=', 'math.aliases', null, '\\leq'),
			// More than the relation.
			entry('nonzero', 'math.aliases', null, '\\neq 0'),
			entry('cause', 'env.annotations', null, '\\because'),
			// A key on a selection, which is no name.
			entry('T', 'math.visual', null, '\\to'),
		];
		expect(relationsOf(entries)).toEqual(['\\because', '\\leq', '\\in']);
	});

	it('puts a relation next to its like, and one that it has no place for behind the others in the order of the file', () => {
		const names = ['gg', 'mapsto', 'cong', 'succ', 'leq', 'Rightarrow', 'therefore', 'prec', 'Leftrightarrow'];
		const entries = [...names.map((name) => entry(name, 'math.names', 'REL')), entry('inn', 'math.aliases', null, '\\in')];
		expect(relationsOf(entries)).toEqual([
			...['\\Leftrightarrow', '\\Rightarrow', '\\therefore', '\\leq', '\\prec', '\\succ', '\\in', '\\mapsto'],
			...['\\gg', '\\cong'],
		]);
	});

	it('has a place for every relation of the real file, the default leading symbols first and in their order', () => {
		const relations = relationsOf(data.entries);
		expect(relations).toEqual([
			...['\\Leftrightarrow', '\\Rightarrow', '\\Leftarrow', '\\because', '\\therefore'],
			...['\\coloneqq', '\\equiv', '\\neq', '\\sim', '\\simeq', '\\approx', '\\approxeq', '\\propto'],
			...['\\leq', '\\geq', '\\ll', '\\prec', '\\preceq', '\\succ', '\\succeq'],
			...['\\in', '\\notin', '\\subset', '\\subseteq', '\\mid', '\\perp'],
			...['\\to', '\\rightarrow', '\\leftarrow', '\\mapsto'],
		]);
		// The settings screen shows and saves chosen items in the order of the list: the defaults are in it already.
		expect(relations.filter((relation) => leadingSymbols.includes(relation))).toEqual(leadingSymbols);
	});

	it('has the default leading symbols among those of the real file', () => {
		const relations = relationsOf(data.entries);
		expect(relations).toEqual(expect.arrayContaining(leadingSymbols));
		expect(relations).toContain('\\rightarrow');
		expect(relations).not.toContain('\\not');
	});
});
