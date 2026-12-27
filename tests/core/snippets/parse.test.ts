import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseSnippetFile, type ObjectNode, SnippetSyntaxError } from '../../../src/core/snippets/parse';

const FILE = new URL('../../../snippets.js', import.meta.url);

function toObject(node: ObjectNode): Record<string, unknown> {
	return Object.fromEntries(
		node.entries.map(({ key, value }) => [key, value.kind === 'string' ? value.value : toObject(value)]),
	);
}

function errorOf(text: string): { line: number; message: string } {
	try {
		parseSnippetFile(text);
	} catch (error) {
		if (error instanceof SnippetSyntaxError) return { line: error.line, message: error.message };
		throw error;
	}
	throw new Error('no error');
}

describe('parseSnippetFile', () => {
	it('reads snippets.js as JavaScript does', async () => {
		const expected = ((await import(FILE.href)) as { default: unknown }).default;
		expect(toObject(parseSnippetFile(readFileSync(FILE, 'utf8')))).toEqual(expected);
	});

	it('accepts comments, CRLF, a BOM and both kinds of quotes', () => {
		const text = '\uFEFF// a\r\nexport default {\r\n\t/* b\r\n */ a: "x\'y", // c\r\n\t\'b c\': { d: \'\\\\alpha\\n\\\\end\' }\r\n}\r\n';
		expect(toObject(parseSnippetFile(text))).toEqual({ a: "x'y", 'b c': { d: '\\alpha\n\\end' } });
	});

	it('keeps repeated keys and their lines', () => {
		const { entries } = parseSnippetFile("export default {\n\ta: '1',\n\ta: '2',\n};");
		expect(entries.map(({ key, line }) => [key, line])).toEqual([['a', 2], ['a', 3]]);
	});

	it.each([
		['missing comma', "export default {\n\ta: 'x'\n\tb: 'y',\n};", 2, 'comma'],
		['missing comma after a group', "export default {\n\ta: {\n\t\tb: 'x',\n\t}\n\tc: 'y',\n};", 4, 'comma'],
		['open quote', "export default {\n\ta: 'x,\n};", 2, 'closing quote'],
		['open brace', "export default {\n\ta: {\n\t\tb: 'x',\n", 2, 'never closed'],
		['extra brace', "export default {\n\ta: 'x',\n}\n}", 4, 'extra'],
		['missing colon', "export default {\n\ta 'x',\n};", 2, 'colon'],
		['unquoted symbol', "export default {\n\t->: 'x',\n};", 2, 'need quotes'],
		['function value', "export default {\n\ta: () => 'x',\n};", 2, 'The value of'],
		['no export', "const a = {};", 1, 'export default'],
	])('explains: %s', (_, text, line, message) => {
		const error = errorOf(text);
		expect(error.line).toBe(line);
		expect(error.message).toContain(message);
	});

	it.each(["'\\alpha'", "'x\\nabla'", "'\\neq'", "'\\times'", "'\\beta'", "'\\{'"])('asks for two backslashes in %s', (value) => {
		expect(errorOf(`export default {\n\ta: ${value},\n};`).message).toContain('backslashes twice');
	});
});
