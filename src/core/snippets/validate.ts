/**
 * Checks the content of snippets.js against docs/features.md 7.2 and 7.3, and flattens it
 * into a list of names.
 */
import type { EntryNode, ObjectNode, StringNode } from './parse';

/** What a name turns into. `block` and `inline` differ only where the file says so. */
export interface Result {
	block: string;
	inline: string;
}

export interface SnippetEntry {
	name: string;
	/** Such as `math.aliases`. The group decides how the name acts. */
	group: string;
	/** Such as `FONT`, for groups that are divided further. */
	category: string | null;
	/** For the categories that only list names (`LETTER`, `DOUBLE`, ...), the listed word. */
	result: Result;
	line: number;
}

export interface SnippetData {
	entries: SnippetEntry[];
	/** `x|inn` in the file: read "xinn" as "x" and "inn". */
	split: [string, string][];
	/** Text names that act only as whole words. */
	words: string[];
}

export interface Issue {
	line: number;
	/** Such as `math.aliases.eps`. */
	path: string;
	message: string;
}

/** `list`: a string of names separated by spaces. `map`: an object of name and result. */
type Shape = 'list' | 'map';

interface GroupRule {
	categories?: Record<string, Shape>;
	/** Whether the group holds entries outside its categories. */
	entries: boolean;
	/** Whether results have holes (`$0`). `selection` also needs `${VISUAL}` or `${EACH_LINE}`. */
	holes?: 'yes' | 'selection';
}

const GROUPS: Record<string, Record<string, GroupRule>> = {
	math: {
		names: {
			entries: false,
			categories: { LETTER: 'list', ORD: 'list', FUNC: 'list', OPR: 'list', BIN: 'list', REL: 'list' },
		},
		aliases: { entries: true },
		wrappers: { entries: false, categories: { FONT: 'map', ACC: 'list', PREFIX: 'map' } },
		scripts: { entries: false, categories: { OPEN: 'map', DOUBLE: 'list', SUP: 'map' } },
		templates: { entries: true, holes: 'yes' },
		expand: { entries: true, holes: 'yes' },
		visual: { entries: true, holes: 'selection' },
	},
	env: {
		aliases: { entries: true },
		templates: { entries: true, holes: 'yes', categories: { ENV: 'map', MAT: 'map' } },
		annotations: { entries: true, holes: 'yes', categories: { TEXT: 'list' } },
	},
	text: {
		aliases: { entries: true },
		templates: { entries: true, holes: 'yes' },
		visual: { entries: true, holes: 'selection' },
		custom: { entries: true, holes: 'yes' },
	},
	exceptions: {},
};

const EXCEPTIONS = ['SPLIT', 'WORD'];

/** Categories whose results have holes although the other entries of the group do not. */
const CATEGORIES_WITH_HOLES = ['OPEN'];

export function validateSnippets(root: ObjectNode): { data: SnippetData; issues: Issue[] } {
	return new Validator().run(root);
}

/** `'argmax amax'` holds two names; a key that ends in a space is a single name. */
export function splitNames(key: string): string[] {
	return key.endsWith(' ') ? [key] : key.split(' ').filter((name) => name !== '');
}

class Validator {
	private readonly entries: SnippetEntry[] = [];
	private readonly split: [string, string][] = [];
	private readonly words: string[] = [];
	private readonly issues: Issue[] = [];

	run(root: ObjectNode): { data: SnippetData; issues: Issue[] } {
		for (const section of this.unique(root, '')) {
			const groups = own(GROUPS, section.key);
			if (!groups) {
				this.report(section, section.key, `모르는 묶음입니다. 쓸 수 있는 것: ${Object.keys(GROUPS).join(', ')}`);
			} else if (section.value.kind !== 'object') {
				this.report(section, section.key, '`{ }`로 묶어야 합니다.');
			} else if (section.key === 'exceptions') {
				this.readExceptions(section.value);
			} else {
				this.readSection(section.key, section.value, groups);
			}
		}
		this.checkDuplicates();
		this.checkReferences(root);
		this.issues.sort((a, b) => a.line - b.line);
		return { data: { entries: this.entries, split: this.split, words: this.words }, issues: this.issues };
	}

	private readSection(name: string, node: ObjectNode, groups: Record<string, GroupRule>): void {
		for (const group of this.unique(node, name)) {
			const path = `${name}.${group.key}`;
			const rule = own(groups, group.key);
			if (!rule) {
				this.report(group, path, `모르는 그룹입니다. 쓸 수 있는 것: ${Object.keys(groups).join(', ')}`);
			} else if (group.value.kind !== 'object') {
				this.report(group, path, '`{ }`로 묶어야 합니다.');
			} else {
				this.readGroup(path, group.value, rule);
			}
		}
	}

	private readGroup(path: string, node: ObjectNode, rule: GroupRule): void {
		for (const entry of this.unique(node, path)) {
			const shape = own(rule.categories ?? {}, entry.key);
			if (shape) {
				this.readCategory(path, entry, shape);
			} else if (rule.entries) {
				this.readEntry(path, null, entry, rule.holes);
			} else {
				const known = Object.keys(rule.categories ?? {}).join(', ');
				this.report(entry, `${path}.${entry.key}`, `모르는 분류입니다. 쓸 수 있는 것: ${known}`);
			}
		}
	}

	private readCategory(group: string, node: EntryNode, shape: Shape): void {
		const category = node.key;
		const path = `${group}.${category}`;
		if (shape === 'list') {
			if (node.value.kind !== 'string') {
				this.report(node, path, '이름을 띄어쓰기로 구분해 따옴표 하나에 적습니다.');
				return;
			}
			for (const word of node.value.value.split(' ').filter((item) => item !== '')) {
				if (category === 'DOUBLE' && word.length !== 1) {
					this.report(node, path, `두 번 치는 첨자는 한 글자여야 합니다: \`${word}\``);
					continue;
				}
				const name = category === 'DOUBLE' ? word + word : word;
				this.add(name, group, category, { block: word, inline: word }, node.line);
			}
			return;
		}
		if (node.value.kind !== 'object') {
			this.report(node, path, '`{ }` 안에 이름과 결과를 적습니다.');
			return;
		}
		const holes = CATEGORIES_WITH_HOLES.includes(category) ? 'yes' : undefined;
		for (const entry of this.unique(node.value, path)) this.readEntry(group, category, entry, holes);
	}

	private readEntry(group: string, category: string | null, entry: EntryNode, holes: GroupRule['holes']): void {
		const path = [group, category, entry.key].filter((part) => part !== null).join('.');
		const names = splitNames(entry.key);
		if (names.length === 0) this.report(entry, path, '이름이 비어 있습니다.');

		const result = this.readResult(path, entry, group.startsWith('math.'));
		if (!result) return;
		for (const text of new Set([result.block, result.inline])) this.checkResult(path, entry, text, holes);
		if (holes === 'selection') {
			for (const name of names) {
				if (name.length !== 1) this.report(entry, path, '선택하고 누르는 키는 한 글자여야 합니다.');
			}
		}
		for (const name of names) this.add(name, group, category, result, entry.line);
	}

	private readResult(path: string, entry: EntryNode, mayDiffer: boolean): Result | null {
		if (entry.value.kind === 'string') return { block: entry.value.value, inline: entry.value.value };
		const parts: Partial<Record<string, StringNode>> = {};
		for (const part of this.unique(entry.value, path)) {
			if (part.value.kind === 'string') parts[part.key] = part.value;
		}
		const { block, inline, ...others } = parts;
		if (!mayDiffer || !block || !inline || Object.keys(others).length > 0) {
			this.report(
				entry,
				path,
				mayDiffer
					? '결과를 둘로 나눌 때는 `{ block: ..., inline: ... }`으로 적습니다.'
					: '결과는 따옴표로 감싼 글자여야 합니다.',
			);
			return null;
		}
		return { block: block.value, inline: inline.value };
	}

	private checkResult(path: string, entry: EntryNode, text: string, holes: GroupRule['holes']): void {
		const numbers = [...new Set([...text.matchAll(/\$(?:\{(\d+):|(\d))/g)].map((m) => Number(m[1] ?? m[2])))];
		numbers.sort((a, b) => a - b);
		if (!holes && numbers.length > 0) {
			this.report(entry, path, '칸(`$0`)이 있는 결과는 `templates`에 적습니다.');
		} else if (numbers.some((number, index) => number !== index)) {
			const found = numbers.map((number) => `$${number}`).join(', ');
			this.report(entry, path, `칸 번호는 $0부터 빠짐없이 이어져야 합니다. 지금은 ${found}입니다.`);
		}
		if (holes === 'selection' && !/\$\{(?:VISUAL|EACH_LINE)\}/.test(text)) {
			this.report(entry, path, '선택한 부분이 들어갈 자리(`${VISUAL}` 또는 `${EACH_LINE}`)가 없습니다.');
		}
		if (!hasBalancedBraces(text)) this.report(entry, path, '중괄호 `{`와 `}`의 짝이 맞지 않습니다.');
	}

	private readExceptions(node: ObjectNode): void {
		for (const entry of this.unique(node, 'exceptions')) {
			const path = `exceptions.${entry.key}`;
			if (!EXCEPTIONS.includes(entry.key)) {
				this.report(entry, path, `모르는 분류입니다. 쓸 수 있는 것: ${EXCEPTIONS.join(', ')}`);
				continue;
			}
			if (entry.value.kind !== 'string') {
				this.report(entry, path, '띄어쓰기로 구분해 따옴표 하나에 적습니다.');
				continue;
			}
			for (const word of entry.value.value.split(' ').filter((item) => item !== '')) {
				if (entry.key === 'WORD') {
					this.words.push(word);
					continue;
				}
				const [left, right, ...rest] = word.split('|');
				if (left && right && rest.length === 0) this.split.push([left, right]);
				else this.report(entry, path, `끊을 위치는 \`x|inn\`처럼 적습니다: \`${word}\``);
			}
		}
	}

	/** Names must be unique where they are typed: in formulas, in text, and per mode on a selection. */
	private checkDuplicates(): void {
		const seen = new Map<string, SnippetEntry>();
		for (const entry of this.entries) {
			const place = placeOf(entry.group);
			const id = `${place}\n${entry.name}`;
			const first = seen.get(id);
			if (first) {
				this.issues.push({
					line: entry.line,
					path: pathOf(entry),
					message: `\`${entry.name}\`은(는) ${first.line}행(${pathOf(first)})에 이미 있는 이름입니다.`,
				});
			} else {
				seen.set(id, entry);
			}
		}
	}

	/** `expand`, `SPLIT` and `WORD` mention names that must exist elsewhere in the file. */
	private checkReferences(root: ObjectNode): void {
		const inMath = new Set(this.entries.filter((e) => placeOf(e.group) === 'math').map((e) => e.name));
		const inText = new Set(this.entries.filter((e) => placeOf(e.group) === 'text').map((e) => e.name));
		for (const entry of this.entries) {
			if (entry.group === 'math.expand' && !inMath.has(entry.name)) {
				this.issues.push({
					line: entry.line,
					path: pathOf(entry),
					message: `\`${entry.name}\`이(가) 수식의 이름에 없어서 Tab으로 펼칠 수 없습니다.`,
				});
			}
		}
		const exceptions = root.entries.find((entry) => entry.key === 'exceptions')?.value;
		const lineOf = (key: string): number =>
			(exceptions?.kind === 'object' && exceptions.entries.find((entry) => entry.key === key)?.line) || root.line;
		for (const [left, right] of this.split) {
			if (inMath.has(right)) continue;
			const message = `\`${left}|${right}\`의 \`${right}\`이(가) 수식의 이름에 없습니다.`;
			this.issues.push({ line: lineOf('SPLIT'), path: 'exceptions.SPLIT', message });
		}
		for (const word of this.words) {
			if (inText.has(word)) continue;
			const message = `\`${word}\`이(가) 본문의 이름에 없습니다.`;
			this.issues.push({ line: lineOf('WORD'), path: 'exceptions.WORD', message });
		}
	}

	/** Entries of an object. JavaScript would keep only the last of two equal keys. */
	private unique(node: ObjectNode, path: string): EntryNode[] {
		const seen = new Map<string, EntryNode>();
		for (const entry of node.entries) {
			const first = seen.get(entry.key);
			if (first) {
				const full = path ? `${path}.${entry.key}` : entry.key;
				this.report(entry, full, `\`${entry.key}\`이(가) ${first.line}행에 이미 있습니다.`);
			} else {
				seen.set(entry.key, entry);
			}
		}
		return [...seen.values()];
	}

	private add(name: string, group: string, category: string | null, result: Result, line: number): void {
		this.entries.push({ name, group, category, result, line });
	}

	private report(node: { line: number }, path: string, message: string): void {
		this.issues.push({ line: node.line, path, message });
	}
}

/** Looks up a key from the file without finding `constructor` and the like. */
function own<T>(record: Record<string, T>, key: string): T | undefined {
	return Object.prototype.hasOwnProperty.call(record, key) ? record[key] : undefined;
}

/** Where a name is typed. Names in different places never compete. */
function placeOf(group: string): string {
	if (group === 'math.expand' || group.endsWith('.visual')) return group;
	return group.startsWith('text.') ? 'text' : 'math';
}

function pathOf(entry: SnippetEntry): string {
	return [entry.group, entry.category, entry.name].filter((part) => part !== null).join('.');
}

function hasBalancedBraces(text: string): boolean {
	const plain = text
		.replace(/\$\{\d+:([^{}]*)\}/g, '$1')
		.replace(/\$\{[A-Z_]+\}/g, '')
		.replace(/\\[^A-Za-z]/g, '');
	let depth = 0;
	for (const char of plain) {
		if (char === '{') depth++;
		if (char === '}') depth--;
		if (depth < 0) return false;
	}
	return depth === 0;
}
