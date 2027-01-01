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
		// A name that ends in a space is one name.
		expect(find(data, 'Eq. ', 'text.templates')).toBeDefined();
		expect(find(data, ',  ', 'math.aliases')).toBeDefined();
		expect(data.split).toContainEqual(['x', 'inn']);
		expect(data.words).toEqual(['dm']);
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
		['command with its backslash in a list', "math: {\n\tnames: {\n\t\tLETTER: 'alpha \\\\beta',\n\t},\n},", 4, 'only letters: `\\beta`'],
		['comma in a list', "math: {\n\twrappers: {\n\t\tACC: 'hat, bar',\n\t},\n},", 4, 'only letters: `hat,`'],
		['doubled subscript that is no letter', "math: {\n\tscripts: {\n\t\tDOUBLE: 'i {',\n\t},\n},", 4, 'single letter: `{`'],
		['doubled subscript of two letters', "math: {\n\tscripts: {\n\t\tDOUBLE: 'i jk',\n\t},\n},", 4, 'single letter: `jk`'],
		['environment with its begin', "env: {\n\ttemplates: {\n\t\tENV: { ali: '\\\\begin{align*}' },\n\t},\n},", 4, 'name of the environment'],
		['matrix that is no name', "env: {\n\ttemplates: {\n\t\tMAT: { mat: 'b matrix' },\n\t},\n},", 4, 'name of the environment'],
		['script that the plugin does not open', "math: {\n\tscripts: {\n\t\tOPEN: { _: '_{\\\\mathrm{$0}}' },\n\t},\n},", 4, '`_{$0}` or `^{$0}`'],
		['tab stop without text in braces', "math: {\n\ttemplates: {\n\t\ta: '{$0}{${1}}',\n\t},\n},", 4, 'Write a tab stop'],
		['tab stop with braces in its text', "math: {\n\ttemplates: {\n\t\ta: '{$0}{${1:\\\\hat{x}}}',\n\t},\n},", 4, 'Write a tab stop'],
		['tab stop in a tab stop', "math: {\n\ttemplates: {\n\t\ta: '${0:a${1:b}}',\n\t},\n},", 4, 'Write a tab stop'],
		['selection outside visual', "math: {\n\ttemplates: {\n\t\ta: '\\\\hat{${VISUAL}}$0',\n\t},\n},", 4, '`${VISUAL}` belongs in `visual`'],
		['lines of the selection outside visual', "text: {\n\taliases: {\n\t\ta: '> ${EACH_LINE}',\n\t},\n},", 4, '`${EACH_LINE}` belongs in `visual`'],
		['third result named __proto__', "math: {\n\taliases: {\n\t\ta: { block: 'b', inline: 'c', __proto__: 'd' },\n\t},\n},", 4, 'two results'],
		['section that is no object', "math: 'x',", 2, 'This must be an object'],
		['group that is no object', "math: {\n\taliases: 'x',\n},", 3, 'This must be an object'],
		['list written as an object', "math: {\n\tnames: {\n\t\tLETTER: { a: 'b' },\n\t},\n},", 4, 'List the names in one string'],
		['names and results written as a string', "env: {\n\ttemplates: {\n\t\tENV: 'ali',\n\t},\n},", 4, 'Write names and results inside'],
		['unknown kind of exception', "exceptions: {\n\tWORDS: 'dm',\n},", 3, 'Unknown category'],
		['exception that is no string', "exceptions: {\n\tWORD: { a: 'b' },\n},", 3, 'List the entries in one string'],
		['split without its bar', "exceptions: {\n\tSPLIT: 'x-inn',\n},", 3, 'Write a split like `x|inn`: `x-inn`'],
		['split in three parts', "exceptions: {\n\tSPLIT: 'x|in|n',\n},", 3, 'Write a split like'],
		['empty name', "math: {\n\taliases: {\n\t\t'': 'a',\n\t},\n},", 4, 'The name is empty.'],
		['key of two characters on a selection', "text: {\n\tvisual: {\n\t\tCC: '${VISUAL}',\n\t},\n},", 4, 'single character'],
		['two results outside formulas', "text: {\n\taliases: {\n\t\ta: { block: 'b', inline: 'c' },\n\t},\n},", 4, 'The result must be a quoted string.'],
	])('reports: %s', (_, body, line, message) => {
		const { issues } = check(body);
		expect(issues).toHaveLength(1);
		expect(issues[0]?.line).toBe(line);
		expect(issues[0]?.message).toContain(message);
	});

	it('reads a tab stop as the template does', () => {
		const { issues } = check(
			"text: {\n\ttemplates: { a: '${0:$x$} $1', b: '${1 \\\\over 2}$ $0', c: '$$0$', d: '$\\\\ref{eq:$0}$$1' },\n},\nmath: {\n\ttemplates: { e: '{${0:x}}{${0:x}}$1' },\n},",
		);
		expect(issues).toEqual([]);
	});

	it('allows the same name in formulas and in text, and on a selection', () => {
		const { issues } = check(
			"math: {\n\taliases: { '->': 'a', C: 'b' },\n\tvisual: { C: '${VISUAL}' },\n},\ntext: {\n\taliases: { '->': 'c' },\n},",
		);
		expect(issues).toEqual([]);
	});
});
