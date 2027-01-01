/**
 * Turns the list of entries of snippets.js into tables that answer "what does this name do?".
 *
 * Which names exist depends on the formula: `env` names only exist in block formulas.
 */
import type { ScriptMark } from '../engine/symbol';
import { parseTemplate, type TemplatePart } from '../engine/template';
import { operatorClass } from '../tex/classes';
import { buildTextTable, type TextTable } from './text-table';
import type { SnippetData, SnippetEntry } from './validate';

export type FormulaKind = 'inline' | 'block';

/** What a name turns into. */
export type Output = PlainOutput | LeadingOutput;

/**
 * A symbol that joins a row to the row above, such as `\Leftrightarrow`. At the start of a row
 * of align it stands before the column, as in `\Leftrightarrow\;&` (docs/features.md 5.3).
 */
export interface LeadingOutput {
	kind: 'leading';
	command: string;
	/** What the name turns into anywhere else. */
	otherwise: PlainOutput;
}

export type PlainOutput =
	| { kind: 'text'; text: string }
	| { kind: 'template'; parts: TemplatePart[] }
	/** Goes around the next symbol, or before it, as in `\,dx`. */
	| { kind: 'wrapper'; command: string; isPrefix: boolean }
	/** Goes to the symbol before. Letters stay letters where a script has just been opened. */
	| { kind: 'script'; mark: ScriptMark; content: string; isLetters: boolean }
	/** Opens a script on the symbol before. */
	| { kind: 'openScript'; mark: ScriptMark }
	/** A note on the formula before, such as `\text{where }`. What goes in front depends on the place. */
	| { kind: 'annotation'; parts: TemplatePart[] };

export interface NameTable {
	names: ReadonlyMap<string, SnippetEntry>;
	/** Length of the longest name. */
	longest: number;
	/** Whether `left` followed by `right` is listed in `exceptions.SPLIT`. */
	isSplit(left: string, right: string): boolean;
	/** Whether a longer name starts with these letters. */
	isBeginning(letters: string): boolean;
	/** `null` when the name stays as typed. */
	outputOf(name: string): Output | null;
	/** What Tab puts in place of a command, such as the limits of `\sum`. */
	expansionOf(command: string): TemplatePart[] | null;
	/** What a key puts around the selection. */
	visualOf(key: string): TemplatePart[] | null;
	/** Names that contain a space, longest first. A space ends all other names. */
	withSpace: readonly string[];
	/** Commands that the names produce, such as `\alpha`. */
	commands: ReadonlySet<string>;
	/**
	 * Signs that a name writes with a backslash in front, such as `%`. MathJax reads the words of
	 * `\text{...}` as TeX too, so the sign needs its backslash there as well.
	 */
	escapes: ReadonlySet<string>;
}

export interface NameTables extends Record<FormulaKind, NameTable> {
	text: TextTable;
}

/** Keys pressed on a selection, and what Tab does after a name. These are not names. */
const NOT_NAMES = ['math.visual', 'math.expand'];

/** Block environments. Matrices also work in inline formulas. */
const isBlockOnly = (entry: SnippetEntry): boolean => entry.group.startsWith('env.') && entry.category !== 'MAT';

export interface TableOptions {
	/** Whether `where`, `if` and the like get `&&` or `\qquad` in front (docs/features.md 5.2). */
	annotationPrefix?: boolean;
	/** Words that turn into a note, such as `where` into `\text{where }`. Names in snippets.js go first. */
	noteWords?: string[];
	/** Commands that stand before the column at the start of a row, such as `\Leftrightarrow` (docs/features.md 5.3). */
	leadingSymbols?: string[];
	/** Whether the names in `text.custom` exist (docs/features.md 16.5). */
	custom?: boolean;
	/** Those of them that do not. */
	customOff?: string[];
	/** Names of colours. Each gets a name in text, such as `color-green` (docs/features.md 8.3). */
	colors?: Iterable<string>;
}

export function buildTables(data: SnippetData, options: TableOptions = {}): NameTables {
	const notes = (options.noteWords ?? []).map(
		(name): SnippetEntry => ({ name, group: 'env.annotations', category: 'WORD', result: { block: name, inline: name }, line: 0 }),
	);
	const entries = [...data.entries.filter((entry) => !entry.group.startsWith('text.')), ...notes];
	const { custom = true, customOff = [] } = options;
	const textEntries = data.entries.filter(({ name, group }) => group !== 'text.custom' || (custom && !customOff.includes(name)));
	return {
		inline: buildTable(entries.filter((entry) => !isBlockOnly(entry)), data.split, 'inline', options),
		block: buildTable(entries, data.split, 'block', options),
		text: buildTextTable({ ...data, entries: textEntries }, options.colors),
	};
}

function buildTable(
	entries: SnippetEntry[],
	split: [string, string][],
	kind: FormulaKind,
	{ annotationPrefix = true, leadingSymbols = [] }: TableOptions,
): NameTable {
	const names = new Map<string, SnippetEntry>();
	const outputs = new Map<string, Output>();
	const beginnings = new Set<string>();
	for (const entry of entries) {
		const { name } = entry;
		if (NOT_NAMES.includes(entry.group) || names.has(name)) continue;
		names.set(name, entry);
		const made = makeOutput(entry, kind);
		const output: PlainOutput | null = made?.kind === 'annotation' && !annotationPrefix ? { ...made, kind: 'template' } : made;
		const command = output && commandOf(output);
		if (output && command !== null && leadingSymbols.includes(command)) outputs.set(name, { kind: 'leading', command, otherwise: output });
		else if (output) outputs.set(name, output);
		for (let length = 1; length < name.length; length++) beginnings.add(name.slice(0, length));
	}

	const expansions = new Map<string, TemplatePart[]>();
	const visuals = new Map<string, TemplatePart[]>();
	for (const entry of entries) {
		if (entry.group === 'math.visual') visuals.set(entry.name, parseTemplate(entry.result[kind]));
		const named = outputs.get(entry.name);
		const output = named?.kind === 'leading' ? named.otherwise : named;
		if (entry.group === 'math.expand' && output?.kind === 'text') {
			expansions.set(output.text, parseTemplate(entry.result[kind]));
		}
	}

	const pairs = new Set(split.map((pair) => pair.join('|')));
	const results = [...outputs.values()].flatMap(textsOf).join('\n');
	return {
		names,
		longest: Math.max(1, ...[...names.keys()].map((name) => name.length)),
		isSplit: (left, right) => pairs.has(`${left}|${right}`),
		isBeginning: (letters) => beginnings.has(letters),
		outputOf: (name) => outputs.get(name) ?? null,
		expansionOf: (command) => expansions.get(command) ?? null,
		visualOf: (key) => visuals.get(key) ?? null,
		withSpace: [...names.keys()].filter((name) => name.includes(' ')).sort((a, b) => b.length - a.length),
		commands: new Set(results.match(/\\[A-Za-z]+/g) ?? []),
		escapes: new Set([...outputs].flatMap(([name, output]) => (isEscape(name, output) ? [name] : []))),
	};
}

/**
 * The order in which relations are offered as leading symbols: first those that join a step of
 * reasoning to the step above, then by kind, a symbol next to its like.
 */
const RELATION_ORDER = [
	...['\\Leftrightarrow', '\\Rightarrow', '\\Leftarrow', '\\because', '\\therefore'],
	...['\\coloneqq', '\\equiv', '\\neq', '\\sim', '\\simeq', '\\approx', '\\approxeq', '\\propto'],
	...['\\leq', '\\geq', '\\ll', '\\prec', '\\preceq', '\\succ', '\\succeq'],
	...['\\in', '\\notin', '\\subset', '\\subseteq', '\\mid', '\\perp'],
	...['\\to', '\\rightarrow', '\\leftarrow', '\\mapsto'],
];

/**
 * The relations that names stand for, such as `\Rightarrow`. These can be leading symbols: a row
 * is led by what a name writes, and joined to the row above by a relation. They come in the order
 * of `RELATION_ORDER`. A relation that is not there follows the others, in the order of the file.
 */
export function relationsOf(entries: SnippetEntry[]): string[] {
	const commands = entries.map((entry) => {
		const output = NOT_NAMES.includes(entry.group) ? null : makeOutput(entry, 'block');
		return output && commandOf(output);
	});
	const relations = [...new Set(commands)].filter((command): command is string => command !== null && operatorClass(command) === 'relation');
	const place = (command: string): number => (RELATION_ORDER.includes(command) ? RELATION_ORDER.indexOf(command) : RELATION_ORDER.length);
	return relations.sort((one, other) => place(one) - place(other));
}

/** Whether the name is one of the signs of TeX that stand for themselves behind a backslash, as `%` in `\%`. */
function isEscape(name: string, output: Output): boolean {
	return /^[#$%&_{}]$/.test(name) && output.kind === 'text' && output.text === `\\${name}`;
}

/** The command that the name stands for and nothing else, as `\because` for `cause`. */
function commandOf(output: PlainOutput): string | null {
	const text = output.kind === 'text' ? output.text : output.kind === 'template' || output.kind === 'annotation' ? output.parts : null;
	const whole = typeof text === 'string' ? text : text?.every((part) => typeof part === 'string') ? text.join('') : null;
	return whole !== null && /^\\[A-Za-z]+$/.test(whole) ? whole : null;
}

function textsOf(output: Output): string[] {
	switch (output.kind) {
		case 'leading':
			return textsOf(output.otherwise);
		case 'text':
			return [output.text];
		case 'template':
		case 'annotation':
			return output.parts.filter((part) => typeof part === 'string');
		case 'wrapper':
			return [output.command];
		case 'script':
			return [output.content];
		default:
			return [];
	}
}

/** `null` for the groups whose names are not read from what is typed. */
function makeOutput({ name, group, category, result }: SnippetEntry, kind: FormulaKind): PlainOutput | null {
	const text = result[kind];
	switch (group) {
		case 'math.names':
			return { kind: 'text', text: `\\${name}` };
		case 'math.aliases':
		case 'env.aliases':
			return { kind: 'text', text };
		case 'math.templates':
			return { kind: 'template', parts: parseTemplate(text) };
		case 'env.templates':
			return { kind: 'template', parts: parseTemplate(category === null ? text : environment(text, kind)) };
		case 'env.annotations':
			return { kind: 'annotation', parts: parseTemplate(category === 'WORD' ? `\\text{${name} }` : text) };
		case 'math.wrappers':
			return { kind: 'wrapper', command: category === 'ACC' ? `\\${name}` : text, isPrefix: category === 'PREFIX' };
		case 'math.scripts':
			if (category === 'OPEN') return { kind: 'openScript', mark: text.startsWith('^') ? '^' : '_' };
			return { kind: 'script', mark: category === 'SUP' ? '^' : '_', content: text, isLetters: category === 'DOUBLE' };
		default:
			return null;
	}
}

/** A formula in text stays on one line. */
function environment(name: string, kind: FormulaKind): string {
	const gap = kind === 'block' ? '\n' : '';
	return `\\begin{${name}}${gap}$0${gap}\\end{${name}}`;
}
