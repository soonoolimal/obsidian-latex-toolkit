import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseSnippetFile } from '../../../src/core/snippets/parse';
import { validateSnippets, type SnippetData } from '../../../src/core/snippets/validate';

const FILE = new URL('../../../snippets.js', import.meta.url);

function check(body: string): ReturnType<typeof validateSnippets> {
	return validateSnippets(parseSnippetFile(`export default {\n${body}\n};`));
}

function find(data: SnippetData, name: string, group: string): SnippetData['entries'][number] | undefined {
	return data.entries.find((entry) => entry.name === name && entry.group === group);
}

describe('validateSnippets', () => {
	it('accepts snippets.js', () => {
		const { data, issues } = validateSnippets(parseSnippetFile(readFileSync(FILE, 'utf8')));
		expect(issues).toEqual([]);

		expect(find(data, 'amax', 'math.templates')?.result).toEqual({
			block: '\\operatorname*{argmax}_{$0}',
			inline: '\\operatorname{argmax}_{$0}',
		});
		expect(find(data, 'ii', 'math.scripts')).toMatchObject({ category: 'DOUBLE', result: { block: 'i' } });
		expect(find(data, 'bmat', 'env.templates')).toMatchObject({ category: 'MAT', result: { block: 'bmatrix' } });
		// Capital names that are entries, not categories.
		expect(find(data, 'PP', 'math.templates')).toMatchObject({ category: null });
		expect(find(data, 'LINE', 'text.templates')).toMatchObject({ category: null });
		// A name that ends in a space is one name.
		expect(find(data, 'Eq. ', 'text.templates')).toBeDefined();
		expect(find(data, ',  ', 'math.aliases')).toBeDefined();
		expect(data.split).toContainEqual(['x', 'inn']);
		expect(data.words).toEqual(['dm', 'LINE']);
		expect(data.breaks).toEqual(['caption']);
		expect(data.items).toEqual(['math-caption']);
	});

	it.each([
		['unknown section', "maths: {},", 2, 'Unknown section'],
		['unknown group', "math: {\n\talias: {},\n},", 3, 'Unknown group'],
		['unknown category', "math: {\n\tnames: {\n\t\tGREEK: 'alpha',\n\t},\n},", 4, 'Unknown category'],
		['same key twice', "math: {\n\taliases: {\n\t\teps: 'a',\n\t\teps: 'b',\n\t},\n},", 5, 'line 4'],
		['same name in two groups', "math: {\n\taliases: {\n\t\t'a eps': 'a',\n\t},\n\ttemplates: {\n\t\teps: 'b$0',\n\t},\n},", 7, 'line 4'],
		['same name in math and env', "math: {\n\taliases: {\n\t\ttab: 'a',\n\t},\n},\nenv: {\n\taliases: {\n\t\ttab: '&',\n\t},\n},", 9, 'line 4'],
		['hole in an alias', "math: {\n\taliases: {\n\t\ta: 'x{$0}',\n\t},\n},", 4, 'templates'],
		['skipped hole', "math: {\n\ttemplates: {\n\t\ta: '{$0}{$2}',\n\t},\n},", 4, '$0, $2'],
		['unbalanced braces', "math: {\n\ttemplates: {\n\t\ta: '\\\\sqrt{$0',\n\t},\n},", 4, 'do not match'],
		['selection without its place', "text: {\n\tvisual: {\n\t\tC: 'x$0',\n\t},\n},", 4, 'VISUAL'],
		['expand of an unknown name', "math: {\n\texpand: {\n\t\tsun: 'x$0',\n\t},\n},", 4, 'sun'],
		['unknown whole word', "exceptions: {\n\tWORD: 'dm',\n},", 3, 'dm'],
		['class that is not one', "exceptions: {\n\tBR: 'caption .note',\n},", 3, '.note'],
		['item class that is not one', "exceptions: {\n\tITEM: 'a b#c',\n},", 3, 'b#c'],
	])('reports: %s', (_, body, line, message) => {
		const { issues } = check(body);
		expect(issues).toHaveLength(1);
		expect(issues[0]?.line).toBe(line);
		expect(issues[0]?.message).toContain(message);
	});

	it('allows the same name in formulas and in text, and on a selection', () => {
		const { issues } = check(
			"math: {\n\taliases: { '->': 'a', C: 'b' },\n\tvisual: { C: '${VISUAL}' },\n},\ntext: {\n\taliases: { '->': 'c' },\n},",
		);
		expect(issues).toEqual([]);
	});
});
