/** The names that act in text, outside formulas. They are never cut (docs/features.md 6). */
import { parseTemplate, type TemplatePart } from '../engine/template';
import type { SnippetData } from './validate';

export interface TextName {
	name: string;
	parts: TemplatePart[];
}

export interface TextTable {
	/** The longest name that `before` ends with. `after` is what follows the cursor. */
	find(before: string, after: string): TextName | null;
	/** What a key puts around the selection. */
	visualOf(key: string): TemplatePart[] | null;
	/**
	 * Whether a line breaks with `<br>` at the cursor: in a span of a class in `exceptions.BR`,
	 * a line of the note would end the span (docs/features.md 6).
	 * @param before The line up to the cursor.
	 */
	breaksWithTag(before: string): boolean;
}

const ENDS_IN_LETTER = /[\p{L}\p{N}_]$/u;
const STARTS_WITH_LETTER = /^[\p{L}\p{N}_]/u;
const SPAN = /<span\b([^>]*)>|<\/span>/g;
const CLASSES = /\bclass\s*=\s*(?:"([^"]*)"|'([^']*)')/;

/** @param colors Names of colours. Each gets a name such as `color-green`. */
export function buildTextTable(data: SnippetData, colors: Iterable<string> = []): TextTable {
	const names: TextName[] = [];
	const visuals = new Map<string, TemplatePart[]>();
	for (const { name, group, result } of data.entries) {
		if (!group.startsWith('text.')) continue;
		const parts = parseTemplate(result.block);
		if (group === 'text.visual') visuals.set(name, parts);
		else names.push({ name, parts });
	}
	for (const color of colors) {
		names.push({ name: `color-${color}`, parts: parseTemplate(`<span style="color: ${color};">$0</span>$1`) });
	}
	names.sort((a, b) => b.name.length - a.name.length);

	const words = new Set(data.words);
	const isFree = (name: string, before: string, after: string): boolean => {
		if (words.has(name) && (ENDS_IN_LETTER.test(before) || STARTS_WITH_LETTER.test(after))) return false;
		// `-->` and `##### ` are longer signs of their own.
		return STARTS_WITH_LETTER.test(name) || !before.endsWith(name.charAt(0));
	};
	return {
		find: (before, after) =>
			names.find(({ name }) => before.endsWith(name) && isFree(name, before.slice(0, -name.length), after)) ?? null,
		visualOf: (key) => visuals.get(key) ?? null,
		breaksWithTag: (before) => openSpans(before).some((classes) => classes.some((name) => data.breaks.includes(name))),
	};
}

/** The classes of each span that is still open at the end of the text. */
function openSpans(text: string): string[][] {
	const open: string[][] = [];
	for (const [, attributes] of text.matchAll(SPAN)) {
		if (attributes === undefined) open.pop();
		else {
			const [, double, single] = CLASSES.exec(attributes) ?? [];
			open.push((double ?? single ?? '').split(/\s+/));
		}
	}
	return open;
}
