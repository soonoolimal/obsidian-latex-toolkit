/**
 * Checks the content of snippets.js against docs/features.md 10.2 and 10.3, and flattens it
 * into a list of names.
 */
import { parseTemplate } from '../engine/template';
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
	/** Classes of spans in which Enter writes `<br>`. */
	breaks: string[];
	/** Classes of spans in which Enter starts the next item, as `(b).` after `(a).`. */
	items: string[];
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
		annotations: { entries: true, holes: 'yes' },
	},
	text: {
		aliases: { entries: true },
		templates: { entries: true, holes: 'yes' },
		visual: { entries: true, holes: 'selection' },
		custom: { entries: true, holes: 'yes' },
	},
	exceptions: {},
};

const EXCEPTIONS = ['SPLIT', 'WORD', 'BR', 'ITEM'];

const CLASS_NAME = /^-?[A-Za-z_][\w-]*$/;

/** Categories whose results have holes although the other entries of the group do not. */
const CATEGORIES_WITH_HOLES = ['OPEN'];

/** What a word looks like, and what to tell when it does not. */
interface WordRule {
	pattern: RegExp;
	message: string;
}

/** A list holds the names of commands, without their backslash. */
const COMMAND_NAME: WordRule = { pattern: /^[A-Za-z]+$/, message: 'A name in this list has only letters' };

const ENVIRONMENT_NAME: WordRule = { pattern: /^[A-Za-z]+[*]?$/, message: 'Write only the name of the environment, such as `align*`' };

/** The categories whose words or results the plugin puts into text of its own, so that it can read nothing else there. */
const WORD_RULES: Partial<Record<string, WordRule>> = {
	DOUBLE: { pattern: /^[A-Za-z]$/, message: 'A doubled subscript must be a single letter' },
	OPEN: { pattern: /^[_^][{][$]0[}]$/, message: 'A script is opened with `_{$0}` or `^{$0}`' },
	ENV: ENVIRONMENT_NAME,
	MAT: ENVIRONMENT_NAME,
};

/** The place of the selection in a result of `visual`. */
const SELECTION = /[$][{](?:VISUAL|EACH_LINE)[}]/g;

/** What is left of a tab stop that the template does not read, such as `${1}` or the start of `${1:\hat{x}}`. */
const BROKEN_STOP = /[$][{]\d+[:}]/;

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
	private readonly breaks: string[] = [];
	private readonly items: string[] = [];
	private readonly issues: Issue[] = [];

	run(root: ObjectNode): { data: SnippetData; issues: Issue[] } {
		for (const section of this.unique(root, '')) {
			const groups = own(GROUPS, section.key);
			if (!groups) {
				this.report(section, section.key, `Unknown section. Use one of: ${Object.keys(GROUPS).join(', ')}`);
			} else if (section.value.kind !== 'object') {
				this.report(section, section.key, 'This must be an object: `{ ... }`.');
			} else if (section.key === 'exceptions') {
				this.readExceptions(section.value);
			} else {
				this.readSection(section.key, section.value, groups);
			}
		}
		this.checkDuplicates();
		this.checkReferences(root);
		this.issues.sort((a, b) => a.line - b.line);
		return { data: { entries: this.entries, split: this.split, words: this.words, breaks: this.breaks, items: this.items }, issues: this.issues };
	}

	private readSection(name: string, node: ObjectNode, groups: Record<string, GroupRule>): void {
		for (const group of this.unique(node, name)) {
			const path = `${name}.${group.key}`;
			const rule = own(groups, group.key);
			if (!rule) {
				this.report(group, path, `Unknown group. Use one of: ${Object.keys(groups).join(', ')}`);
			} else if (group.value.kind !== 'object') {
				this.report(group, path, 'This must be an object: `{ ... }`.');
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
				this.report(entry, `${path}.${entry.key}`, `Unknown category. Use one of: ${known}`);
			}
		}
	}

	private readCategory(group: string, node: EntryNode, shape: Shape): void {
		const category = node.key;
		const path = `${group}.${category}`;
		if (shape === 'list') {
			if (node.value.kind !== 'string') {
				this.report(node, path, 'List the names in one string, separated by spaces.');
				return;
			}
			const rule = WORD_RULES[category] ?? COMMAND_NAME;
			for (const word of node.value.value.split(' ').filter((item) => item !== '')) {
				if (!rule.pattern.test(word)) {
					this.report(node, path, `${rule.message}: \`${word}\``);
					continue;
				}
				const name = category === 'DOUBLE' ? word + word : word;
				this.add(name, group, category, { block: word, inline: word }, node.line);
			}
			return;
		}
		if (node.value.kind !== 'object') {
			this.report(node, path, 'Write names and results inside `{ ... }`.');
			return;
		}
		const holes = CATEGORIES_WITH_HOLES.includes(category) ? 'yes' : undefined;
		for (const entry of this.unique(node.value, path)) this.readEntry(group, category, entry, holes);
	}

	private readEntry(group: string, category: string | null, entry: EntryNode, holes: GroupRule['holes']): void {
		const path = [group, category, entry.key].filter((part) => part !== null).join('.');
		const names = splitNames(entry.key);
		if (names.length === 0) this.report(entry, path, 'The name is empty.');

		const result = this.readResult(path, entry, group.startsWith('math.'));
		if (!result) return;
		const rule = category === null ? undefined : WORD_RULES[category];
		for (const text of new Set([result.block, result.inline])) {
			this.checkResult(path, entry, text, holes);
			if (rule && !rule.pattern.test(text)) this.report(entry, path, `${rule.message}: \`${text}\``);
		}
		if (holes === 'selection') {
			for (const name of names) {
				if (name.length !== 1) this.report(entry, path, 'The key pressed on a selection must be a single character.');
			}
		}
		for (const name of names) this.add(name, group, category, result, entry.line);
	}

	private readResult(path: string, entry: EntryNode, mayDiffer: boolean): Result | null {
		if (entry.value.kind === 'string') return { block: entry.value.value, inline: entry.value.value };
		// Without a prototype, so that `__proto__` is a key like any other.
		const parts = Object.create(null) as Partial<Record<string, StringNode>>;
		for (const part of this.unique(entry.value, path)) {
			if (part.value.kind === 'string') parts[part.key] = part.value;
		}
		const { block, inline, ...others } = parts;
		if (!mayDiffer || !block || !inline || Object.keys(others).length > 0) {
			this.report(
				entry,
				path,
				mayDiffer
					? 'To give two results, write `{ block: ..., inline: ... }`.'
					: 'The result must be a quoted string.',
			);
			return null;
		}
		return { block: block.value, inline: inline.value };
	}

	/** Reads a result as the plugin will: a tab stop is what `parseTemplate` takes for one, and nothing else. */
	private checkResult(path: string, entry: EntryNode, text: string, holes: GroupRule['holes']): void {
		const parts = parseTemplate(text);
		const numbers = [...new Set(parts.flatMap((part) => (typeof part === 'string' ? [] : [part.number])))].sort((a, b) => a - b);
		const isBroken = parts.some((part) => typeof part === 'string' && BROKEN_STOP.test(part));
		if (isBroken) this.report(entry, path, 'Write a tab stop as `$1` or `${1:text}`. The text cannot contain braces.');
		if (!holes && numbers.length > 0) {
			this.report(entry, path, 'A result with a tab stop (`$0`) belongs in `templates`.');
		} else if (!isBroken && numbers.some((number, index) => number !== index)) {
			const found = numbers.map((number) => `$${number}`).join(', ');
			this.report(entry, path, `Tab stops must count up from $0 without gaps. Found: ${found}.`);
		}
		const [selection] = text.match(SELECTION) ?? [];
		if (holes === 'selection' && selection === undefined) {
			this.report(entry, path, 'The place for the selection (`${VISUAL}` or `${EACH_LINE}`) is missing.');
		} else if (holes !== 'selection' && selection !== undefined) {
			this.report(entry, path, `\`${selection}\` belongs in \`visual\`.`);
		}
		const written = parts.map((part) => (typeof part === 'string' ? part : part.placeholder)).join('');
		if (!hasBalancedBraces(written)) this.report(entry, path, 'The braces `{` and `}` do not match.');
	}

	private readExceptions(node: ObjectNode): void {
		for (const entry of this.unique(node, 'exceptions')) {
			const path = `exceptions.${entry.key}`;
			if (!EXCEPTIONS.includes(entry.key)) {
				this.report(entry, path, `Unknown category. Use one of: ${EXCEPTIONS.join(', ')}`);
				continue;
			}
			if (entry.value.kind !== 'string') {
				this.report(entry, path, 'List the entries in one string, separated by spaces.');
				continue;
			}
			for (const word of entry.value.value.split(' ').filter((item) => item !== '')) {
				if (entry.key === 'WORD') {
					this.words.push(word);
					continue;
				}
				if (entry.key === 'BR' || entry.key === 'ITEM') {
					if (CLASS_NAME.test(word)) (entry.key === 'BR' ? this.breaks : this.items).push(word);
					else this.report(entry, path, `Write the class of a span, such as \`caption\`: \`${word}\``);
					continue;
				}
				const [left, right, ...rest] = word.split('|');
				if (left && right && rest.length === 0) this.split.push([left, right]);
				else this.report(entry, path, `Write a split like \`x|inn\`: \`${word}\``);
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
					message: `The name \`${entry.name}\` is already used in line ${first.line} (${pathOf(first)}).`,
				});
			} else {
				seen.set(id, entry);
			}
		}
	}

	/** `expand` and `WORD` mention names that must exist elsewhere in the file. */
	private checkReferences(root: ObjectNode): void {
		const inMath = new Set(this.entries.filter((e) => placeOf(e.group) === 'math').map((e) => e.name));
		const inText = new Set(this.entries.filter((e) => placeOf(e.group) === 'text').map((e) => e.name));
		for (const entry of this.entries) {
			if (entry.group === 'math.expand' && !inMath.has(entry.name)) {
				this.issues.push({
					line: entry.line,
					path: pathOf(entry),
					message: `\`${entry.name}\` is not a math name, so Tab cannot expand it.`,
				});
			}
		}
		const exceptions = root.entries.find((entry) => entry.key === 'exceptions')?.value;
		const lineOf = (key: string): number =>
			(exceptions?.kind === 'object' && exceptions.entries.find((entry) => entry.key === key)?.line) || root.line;
		for (const word of this.words) {
			if (inText.has(word)) continue;
			const message = `\`${word}\` is not a text name.`;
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
				this.report(entry, full, `\`${entry.key}\` is already in line ${first.line}.`);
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

/** @param text A result as it is written out, with what stands in its tab stops. */
function hasBalancedBraces(text: string): boolean {
	const plain = text.replace(SELECTION, '').replace(/\\[^A-Za-z]/g, '');
	let depth = 0;
	for (const char of plain) {
		if (char === '{') depth++;
		if (char === '}') depth--;
		if (depth < 0) return false;
	}
	return depth === 0;
}
