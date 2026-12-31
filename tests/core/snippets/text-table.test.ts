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

	it('finds the caption of the cursor, with the classes of `exceptions`', () => {
		expect(table.captionAt('<span class="caption">a')).toEqual({ kind: 'break', content: 'a' });
		expect(table.captionAt('<span class="note">a <span class="list">(a). b')).toEqual({ kind: 'item', content: '(a). b' });
		expect(table.captionAt('<span class="caption">a</span> b')).toBeNull();
		expect(table.captionAt('<span class="h4">a')).toBeNull();
	});

	it('keeps the keys for a selection apart', () => {
		expect(find('C')).toBeNull();
		expect(table.visualOf('C')).toEqual(['==${VISUAL}==']);
	});
});
