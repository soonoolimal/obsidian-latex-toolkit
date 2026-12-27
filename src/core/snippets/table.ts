/**
 * Turns the list of entries of snippets.js into tables that answer "what does this name do?".
 *
 * Which names exist depends on the formula: `env` names only exist in block formulas.
 */
import type { SnippetData, SnippetEntry } from './validate';

export type FormulaKind = 'inline' | 'block';

export interface NameTable {
	names: ReadonlyMap<string, SnippetEntry>;
	/** Length of the longest name. */
	longest: number;
	/** Whether `left` followed by `right` is listed in `exceptions.SPLIT`. */
	isSplit(left: string, right: string): boolean;
	/** The text that a name turns into, or `null` when it stays as typed. */
	resultOf(name: string): string | null;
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

/** Groups that the engine handles so far. Names of other groups take part in cutting only. */
const HANDLED = ['math.names', 'math.aliases'];

export function buildTables(data: SnippetData): NameTables {
	const entries = data.entries.filter((entry) => !entry.group.startsWith('text.') && !NOT_NAMES.includes(entry.group));
	return {
		inline: buildTable(entries.filter((entry) => !isBlockOnly(entry)), data.split, 'inline'),
		block: buildTable(entries, data.split, 'block'),
	};
}

function buildTable(entries: SnippetEntry[], split: [string, string][], kind: FormulaKind): NameTable {
	const names = new Map<string, SnippetEntry>();
	for (const entry of entries) {
		if (!names.has(entry.name)) names.set(entry.name, entry);
	}
	const pairs = new Set(split.map((pair) => pair.join('|')));
	const resultOf = (name: string): string | null => {
		const entry = names.get(name);
		if (!entry || !HANDLED.includes(entry.group)) return null;
		return entry.group === 'math.names' ? `\\${name}` : entry.result[kind];
	};
	const results = [...names.keys()].map((name) => resultOf(name) ?? '');
	return {
		names,
		longest: Math.max(1, ...[...names.keys()].map((name) => name.length)),
		isSplit: (left, right) => pairs.has(`${left}|${right}`),
		resultOf,
		withSpace: [...names.keys()].filter((name) => name.includes(' ')).sort((a, b) => b.length - a.length),
		commands: new Set(results.flatMap((result) => result.match(/\\[A-Za-z]+/g) ?? [])),
	};
}
