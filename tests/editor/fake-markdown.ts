/**
 * Stands in for Obsidian's Markdown mode, which is not available outside Obsidian.
 * It builds the same tree for formulas as Obsidian 1.16.2: tokens at the top of the tree in
 * paragraphs, but inside one `HyperMD-math` node per line in block formulas. Code blocks also
 * have one node per line.
 */
import { defineLanguageFacet, Language } from '@codemirror/language';
import { type Input, NodeSet, NodeType, Parser, type PartialParse, Tree } from '@lezer/common';

const names = {
	document: 'Document',
	emptyLine: 'HyperMD-empty-line',
	mathLine: 'HyperMD-math',
	quote: 'formatting_formatting-quote_quote',
	codeLine: 'HyperMD-codeblock_HyperMD-codeblock-bg',
	codeMark: 'formatting_formatting-code_inline-code',
	code: 'inline-code',
	math: 'math',
	command: 'math_tag',
	inlineBegin: 'formatting_formatting-math_formatting-math-begin_keyword_math',
	blockBegin: 'formatting_formatting-math_formatting-math-begin_keyword_math_math-block',
	end: 'formatting_formatting-math_formatting-math-end_keyword_math_math-',
} as const;

type Name = keyof typeof names;

const keys = Object.keys(names) as Name[];
const nodeSet = new NodeSet(keys.map((key, id) => NodeType.define({ id, name: names[key], top: key === 'document' })));

interface Token {
	name: Name;
	from: number;
	to: number;
}

function makeTree(name: Name, children: { tree: Tree; from: number }[], from: number, to: number): Tree {
	const type = nodeSet.types[keys.indexOf(name)];
	if (!type) throw new Error(name);
	return new Tree(type, children.map((child) => child.tree), children.map((child) => child.from - from), to - from);
}

function parse(text: string): Tree {
	const nodes: { tree: Tree; from: number }[] = [];
	let open: '$' | '$$' | null = null;
	let isCodeBlock = false;
	let lineStart = 0;

	for (const line of text.split('\n')) {
		const tokens: Token[] = [];
		let isMathLine = open === '$$';
		let pos = 0;
		const take = (name: Name, length: number): void => {
			tokens.push({ name, from: lineStart + pos, to: lineStart + pos + length });
			pos += length;
		};

		const quote = /^(?:> ?)+/.exec(line);
		if (quote) take('quote', quote[0].length);
		const isFence = !open && line.startsWith('```', pos);
		const isCodeLine = isCodeBlock || isFence;
		if (isFence) isCodeBlock = !isCodeBlock;
		if (isCodeLine) pos = line.length;
		while (pos < line.length) {
			const rest = line.slice(pos);
			if (open) {
				if (rest.startsWith(open)) {
					take('end', open.length);
					open = null;
				} else {
					const command = /^\\(?:[A-Za-z]+|.)/.exec(rest);
					if (command) take('command', command[0].length);
					else take('math', /^[^$\\]+|^./.exec(rest)?.[0].length ?? 1);
				}
			} else if (rest.startsWith('$$')) {
				open = '$$';
				isMathLine = true;
				take('blockBegin', 2);
			} else if (/^\$[^\s$][^$]*\$/.test(rest)) {
				open = '$';
				take('inlineBegin', 1);
			} else {
				const code = /^`([^`]+)`/.exec(rest);
				if (code?.[1]) {
					take('codeMark', 1);
					take('code', code[1].length);
					take('codeMark', 1);
				} else pos += /^[^$`]+|^./.exec(rest)?.[0].length ?? 1;
			}
		}

		const trees = tokens.map((token) => ({ tree: makeTree(token.name, [], token.from, token.to), from: token.from }));
		const lineEnd = lineStart + line.length;
		if (line === '') nodes.push({ tree: makeTree('emptyLine', [], lineStart, lineEnd), from: lineStart });
		else if (isCodeLine) nodes.push({ tree: makeTree('codeLine', trees, lineStart, lineEnd), from: lineStart });
		else if (isMathLine) nodes.push({ tree: makeTree('mathLine', trees, lineStart, lineEnd), from: lineStart });
		else nodes.push(...trees);
		lineStart = lineEnd + 1;
	}
	return makeTree('document', nodes, 0, text.length);
}

class FakeParser extends Parser {
	createParse(input: Input): PartialParse {
		return {
			parsedPos: input.length,
			stoppedAt: null,
			stopAt: () => undefined,
			advance: () => parse(input.read(0, input.length)),
		};
	}
}

export const fakeMarkdown = new Language(defineLanguageFacet(), new FakeParser(), [], 'hypermd').extension;
