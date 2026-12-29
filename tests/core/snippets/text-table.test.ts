import { describe, expect, it } from 'vitest';
import { parseSnippetFile } from '../../../src/core/snippets/parse';
import { buildTextTable } from '../../../src/core/snippets/text-table';
import { validateSnippets } from '../../../src/core/snippets/validate';

const source = `export default {
	text: {
		aliases: { '<-': '←', '<->': '↔', '->': '→', ok: 'OK' },
		visual: { C: '==\${VISUAL}==' },
	},
	exceptions: { WORD: 'ok', BR: 'caption note', ITEM: 'list' },
};`;

const table = buildTextTable(validateSnippets(parseSnippetFile(source)).data);
const find = (before: string, after = ''): string | null => table.find(before, after)?.name ?? null;

describe('buildTextTable', () => {
	it('makes a name for each colour', () => {
		const { data } = validateSnippets(parseSnippetFile(source));
		const { find: findIn } = buildTextTable(data, ['green', 'my-red']);
		expect(findIn('a color-green', '')?.parts[0]).toBe('<span style="color: green;">');
		expect(findIn('color-my-red', '')?.name).toBe('color-my-red');
		expect(findIn('color-blue', '')).toBeNull();
	});

	it('finds the longest name at the end', () => {
		expect(find('a <->')).toBe('<->');
		expect(find('a ->')).toBe('->');
		expect(find('-> a')).toBeNull();
	});

	it('leaves a sign alone that goes on from the same sign', () => {
		expect(find('-->')).toBeNull();
		expect(find('<<-')).toBeNull();
	});

	it('takes the names in WORD only as whole words', () => {
		expect(find('ok')).toBe('ok');
		expect(find('(ok', ')')).toBe('ok');
		expect(find('book')).toBeNull();
		expect(find('값ok')).toBeNull();
		expect(find('ok', 'ay')).toBeNull();
	});

	it('finds the span of the cursor that Enter treats in its own way', () => {
		expect(table.spanAt('<span class="caption">a')).toEqual({ kind: 'break', start: 22 });
		expect(table.spanAt('a <span class="wide note">b <span style="color: red;">c</span> d')?.kind).toBe('break');
		expect(table.spanAt('<span class="list">(a). x.\n(b). y')).toEqual({ kind: 'item', start: 19 });
		expect(table.spanAt('<span class="list">a <span class="note">b')?.kind).toBe('break');
		expect(table.spanAt('<span class="note">a <span class="list">b')?.kind).toBe('item');
		expect(table.spanAt('<span class="caption">a</span> b')).toBeNull();
		expect(table.spanAt('<span class="captions">a')).toBeNull();
		expect(table.spanAt('<div class="caption">a')).toBeNull();
		expect(table.spanAt('caption')).toBeNull();
	});

	it('keeps the keys for a selection apart', () => {
		expect(find('C')).toBeNull();
		expect(table.visualOf('C')).toEqual(['==${VISUAL}==']);
	});
});
