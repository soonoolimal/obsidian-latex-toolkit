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
		if (!start) this.fail('파일은 `export default {`로 시작해야 합니다.');
		this.advance(start[0].length);
		this.skipSpace();
		if (this.peek() !== '{') this.fail('`export default` 뒤에는 `{`가 와야 합니다.');
		const root = this.parseObject();
		this.skipSpace();
		if (this.peek() === ';') this.advance(1);
		this.skipSpace();
		if (this.pos < this.text.length) {
			this.fail('마지막 `}` 뒤에 다른 내용이 있습니다. 중간에 `}`가 하나 더 있는지 확인하십시오.');
		}
		return root;
	}

	private parseObject(): ObjectNode {
		const node: ObjectNode = { kind: 'object', entries: [], line: this.line };
		this.advance(1);
		for (;;) {
			this.skipSpace();
			if (this.peek() === '}') {
				this.advance(1);
				return node;
			}
			this.failAtEnd(node.line);
			const entry = this.parseEntry();
			node.entries.push(entry);

			const endLine = this.line;
			this.skipSpace();
			if (this.peek() === ',') {
				this.advance(1);
			} else if (this.peek() !== '}') {
				this.failAtEnd(node.line);
				throw new SnippetSyntaxError(endLine, '이 줄 끝에 쉼표(,)가 빠졌습니다.');
			}
		}
	}

	private parseEntry(): EntryNode {
		const line = this.line;
		const key = this.parseKey();
		this.skipSpace();
		if (this.peek() !== ':') this.fail(`이름 \`${key}\` 뒤에 콜론(:)이 빠졌습니다.`);
		this.advance(1);
		this.skipSpace();
		const next = this.peek();
		if (next === '{') return { key, value: this.parseObject(), line };
		if (next === "'" || next === '"') return { key, value: this.parseString(), line };
		return this.fail(`\`${key}\`의 값은 따옴표로 감싼 글자이거나 \`{ }\`여야 합니다.`);
	}

	private parseKey(): string {
		const next = this.peek();
		if (next === "'" || next === '"') return this.parseString().value;
		const word = /^[A-Za-z_$][\w$]*/.exec(this.text.slice(this.pos, this.pos + 200));
		if (!word) return this.fail('이름이 와야 할 자리입니다. 기호가 든 이름은 따옴표로 감쌉니다.');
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
				this.fail(`따옴표(${quote})를 닫지 않았습니다.`);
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
		return this.fail(`백슬래시는 두 번 적습니다: \`\\${word}\` → \`\\\\${word}\``);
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
			throw new SnippetSyntaxError(openLine, '이 줄에서 연 `{`를 닫지 않았습니다.');
		}
	}

	private fail(message: string): never {
		throw new SnippetSyntaxError(this.line, message);
	}
}
