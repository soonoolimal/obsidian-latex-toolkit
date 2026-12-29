import { describe, expect, it } from 'vitest';
import { parseSnippetFile } from '../../../src/core/snippets/parse';
import { buildTextTable } from '../../../src/core/snippets/text-table';
import { validateSnippets } from '../../../src/core/snippets/validate';

const source = `export default {
	text: {
		aliases: { '<-': '←', '<->': '↔', '->': '→', ok: 'OK' },
		visual: { C: '==\${VISUAL}==' },
	},
	exceptions: { WORD: 'ok', BR: 'caption note' },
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

	it('knows the spans that break with <br>', () => {
		expect(table.breaksWithTag('<span class="caption">a')).toBe(true);
		expect(table.breaksWithTag('a <span class="wide note">b <span style="color: red;">c</span> d')).toBe(true);
		expect(table.breaksWithTag('<span class="caption">a</span> b')).toBe(false);
		expect(table.breaksWithTag('<span class="captions">a')).toBe(false);
		expect(table.breaksWithTag('<div class="caption">a')).toBe(false);
		expect(table.breaksWithTag('caption')).toBe(false);
	});

	it('keeps the keys for a selection apart', () => {
		expect(find('C')).toBeNull();
		expect(table.visualOf('C')).toEqual(['==${VISUAL}==']);
	});
});
