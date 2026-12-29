/**
 * Reads the text of snippets.js without running it.
 *
 * The file is a plain object of strings, so a small parser is enough. Compared with
 * evaluating the file, it knows the line of every entry, sees keys that JavaScript would
 * silently overwrite, and can explain mistakes such as a missing comma or `'\alpha'`.
 */

export interface StringNode {
	kind: 'string';
	value: string;
	line: number;
}

export interface ObjectNode {
	kind: 'object';
	entries: EntryNode[];
	line: number;
}

export interface EntryNode {
	key: string;
	value: StringNode | ObjectNode;
	line: number;
}

export class SnippetSyntaxError extends Error {
	constructor(
		readonly line: number,
		message: string,
	) {
		super(message);
		this.name = 'SnippetSyntaxError';
	}
}

/** The file has five levels of `{`. Far beyond them, reading on would only use up the stack. */
const MAX_DEPTH = 50;

/** Commands that start with `n`: `'\nabla'` is a line break followed by "abla" in JavaScript. */
const COMMAND_AFTER_N = /^n(?:abla|e|earrow|eg|eq|ewline|exists|i|obreak|onumber|ormalsize|ot|otag|otin|u)(?![A-Za-z])/;

export function parseSnippetFile(text: string): ObjectNode {
	return new Parser(text).parseFile();
}

class Parser {
	private pos = 0;
	private line = 1;

	constructor(private readonly text: string) {
		if (text.startsWith('\uFEFF')) this.pos = 1;
	}

	parseFile(): ObjectNode {
		this.skipSpace();
		const start = /^export\s+default\b/.exec(this.text.slice(this.pos));
		if (!start) this.fail('The file must start with `export default {`.');
		this.advance(start[0].length);
		this.skipSpace();
		if (this.peek() !== '{') this.fail('`export default` must be followed by `{`.');
		const root = this.parseObject(1);
		this.skipSpace();
		if (this.peek() === ';') this.advance(1);
		this.skipSpace();
		if (this.pos < this.text.length) {
			this.fail('There is text after the last `}`. Check for an extra `}` above.');
		}
		return root;
	}

	private parseObject(depth: number): ObjectNode {
		if (depth > MAX_DEPTH) this.fail('Too many `{` inside one another.');
		const node: ObjectNode = { kind: 'object', entries: [], line: this.line };
		this.advance(1);
		for (;;) {
			this.skipSpace();
			if (this.peek() === '}') {
				this.advance(1);
				return node;
			}
			this.failAtEnd(node.line);
			const entry = this.parseEntry(depth);
			node.entries.push(entry);

			const endLine = this.line;
			this.skipSpace();
			if (this.peek() === ',') {
				this.advance(1);
			} else if (this.peek() !== '}') {
				this.failAtEnd(node.line);
				throw new SnippetSyntaxError(endLine, 'Missing comma at the end of this line.');
			}
		}
	}

	private parseEntry(depth: number): EntryNode {
		const line = this.line;
		const key = this.parseKey();
		this.skipSpace();
		if (this.peek() !== ':') this.fail(`Missing colon after the name \`${key}\`. Names with symbols or spaces need quotes.`);
		this.advance(1);
		this.skipSpace();
		const next = this.peek();
		if (next === '{') return { key, value: this.parseObject(depth + 1), line };
		if (next === "'" || next === '"') return { key, value: this.parseString(), line };
		return this.fail(`The value of \`${key}\` must be a quoted string or \`{ ... }\`.`);
	}

	private parseKey(): string {
		const next = this.peek();
		if (next === "'" || next === '"') return this.parseString().value;
		const word = /^[A-Za-z_$][\w$]*/.exec(this.text.slice(this.pos, this.pos + 200));
		if (!word) return this.fail('Expected a name. Names with symbols need quotes.');
		this.advance(word[0].length);
		return word[0];
	}

	private parseString(): StringNode {
		const line = this.line;
		const quote = this.peek();
		let value = '';
		this.advance(1);
		for (;;) {
			const char = this.peek();
			if (char === '' || char === '\n' || char === '\r') {
				this.fail(`Missing closing quote (${quote}).`);
			}
			if (char === quote) {
				this.advance(1);
				return { kind: 'string', value, line };
			}
			if (char === '\\') {
				value += this.parseEscape();
			} else {
				value += char;
				this.advance(1);
			}
		}
	}

	private parseEscape(): string {
		const rest = this.text.slice(this.pos + 1, this.pos + 20);
		const char = rest.charAt(0);
		if (char === 'n' && !COMMAND_AFTER_N.test(rest)) {
			this.advance(2);
			return '\n';
		}
		if (char === '\\' || char === "'" || char === '"') {
			this.advance(2);
			return char;
		}
		const word = /^[A-Za-z]+/.exec(rest)?.[0] ?? char;
		return this.fail(`Write backslashes twice: \`\\${word}\` → \`\\\\${word}\``);
	}

	private skipSpace(): void {
		const match = /^(?:\s|\/\/[^\n]*|\/\*[^]*?\*\/)*/.exec(this.text.slice(this.pos));
		this.advance(match?.[0].length ?? 0);
	}

	private peek(): string {
		return this.text.charAt(this.pos);
	}

	private advance(length: number): void {
		for (const end = this.pos + length; this.pos < end; this.pos++) {
			if (this.text[this.pos] === '\n') this.line++;
		}
	}

	private failAtEnd(openLine: number): void {
		if (this.pos >= this.text.length) {
			throw new SnippetSyntaxError(openLine, 'The `{` opened in this line is never closed.');
		}
	}

	private fail(message: string): never {
		throw new SnippetSyntaxError(this.line, message);
	}
}
