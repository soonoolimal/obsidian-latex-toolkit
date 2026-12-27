/**
 * Turns the list of entries of snippets.js into tables that answer "what does this name do?".
 *
 * Which names exist depends on the formula: `env` names only exist in block formulas.
 */
import { parseTemplate, type TemplatePart } from '../engine/template';
import type { SnippetData, SnippetEntry } from './validate';

export type FormulaKind = 'inline' | 'block';

/** What a name turns into. */
export type Output = { kind: 'text'; text: string } | { kind: 'template'; parts: TemplatePart[] };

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
	/** Names that contain a space, longest first. A space ends all other names. */
	withSpace: readonly string[];
	/** Commands that the names produce, such as `\alpha`. */
	commands: ReadonlySet<string>;
}

export type NameTables = Record<FormulaKind, NameTable>;

/** Keys pressed on a selection, and what Tab does after a name. These are not names. */
const NOT_NAMES = ['math.visual', 'math.expand'];

/** Block environments. Matrices also work in inline formulas. */
const isBlockOnly = (entry: SnippetEntry): boolean => entry.group.startsWith('env.') && entry.category !== 'MAT';

export function buildTables(data: SnippetData): NameTables {
	const entries = data.entries.filter((entry) => !entry.group.startsWith('text.'));
	return {
		inline: buildTable(entries.filter((entry) => !isBlockOnly(entry)), data.split, 'inline'),
		block: buildTable(entries, data.split, 'block'),
	};
}

function buildTable(entries: SnippetEntry[], split: [string, string][], kind: FormulaKind): NameTable {
	const names = new Map<string, SnippetEntry>();
	const outputs = new Map<string, Output>();
	const beginnings = new Set<string>();
	for (const entry of entries) {
		const { name } = entry;
		if (NOT_NAMES.includes(entry.group) || names.has(name)) continue;
		names.set(name, entry);
		const output = makeOutput(entry, kind);
		if (output) outputs.set(name, output);
		for (let length = 1; length < name.length; length++) beginnings.add(name.slice(0, length));
	}

	const expansions = new Map<string, TemplatePart[]>();
	for (const entry of entries) {
		const output = outputs.get(entry.name);
		if (entry.group === 'math.expand' && output?.kind === 'text') {
			expansions.set(output.text, parseTemplate(entry.result[kind]));
		}
	}

	const pairs = new Set(split.map((pair) => pair.join('|')));
	const results = [...outputs.values()].flatMap((output) => (output.kind === 'text' ? [output.text] : output.parts));
	return {
		names,
		longest: Math.max(1, ...[...names.keys()].map((name) => name.length)),
		isSplit: (left, right) => pairs.has(`${left}|${right}`),
		isBeginning: (letters) => beginnings.has(letters),
		outputOf: (name) => outputs.get(name) ?? null,
		expansionOf: (command) => expansions.get(command) ?? null,
		withSpace: [...names.keys()].filter((name) => name.includes(' ')).sort((a, b) => b.length - a.length),
		commands: new Set(results.flatMap((part) => (typeof part === 'string' ? (part.match(/\\[A-Za-z]+/g) ?? []) : []))),
	};
}

/** Names of the groups that are not handled here yet take part in cutting only. */
function makeOutput(entry: SnippetEntry, kind: FormulaKind): Output | null {
	const result = entry.result[kind];
	if (entry.group === 'math.names') return { kind: 'text', text: `\\${entry.name}` };
	if (entry.group === 'math.aliases') return { kind: 'text', text: result };
	if (entry.group === 'math.templates' || (entry.group === 'math.scripts' && entry.category === 'OPEN')) {
		return { kind: 'template', parts: parseTemplate(result) };
	}
	return null;
}
