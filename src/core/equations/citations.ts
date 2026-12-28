// Derived from friedparrot/obsidian-equation-citator@1.3.12 (src/utils/core/citation_utils.tsx,
// src/utils/string_processing/regexp_utils.tsx, src/utils/parsers/footnote_parser.tsx),
// Apache-2.0, Copyright 2025 FriedParrot. Modified for LaTeX Toolkit.

/**
 * Citations of formulas: `$\ref{eq:1.1}$`, several at once as in `1.1, 1.3`, a range as in
 * `1.1~3`, and a formula of another note as in `1^{2.3}` with the footnote `[^1]: [[Other note]]`.
 */
import { closesFence, codeEnd, fenceAt, propertiesEnd } from './note';
import type { Change } from './number';

export interface RenamedCitations {
	/** One change for each citation that names another number now. */
	changes: Change[];
	/** The labels that the citations name, before the change. */
	cited: Set<string>;
}

/** An inline formula. The dollar signs do not touch a space on the inside, nor another dollar sign. */
const INLINE_FORMULA = /(?<![\\$])\$(?![$\s])((?:\\\$|[^$])*?)(?<![\\\s])\$(?!\$)/g;

const PREFIX = /^\s*eq:/;

/**
 * @param renamed The labels of the formulas of one note, and their numbers now.
 * @param footnotes In another note: its footnotes that name that note. `null` in the note itself.
 */
export function renameCitations(
	text: string,
	renamed: ReadonlyMap<string, string>,
	footnotes: ReadonlySet<string> | null,
): RenamedCitations {
	const changes: Change[] = [];
	const cited = new Set<string>();
	const rename = (label: string): string => {
		cited.add(label);
		return renamed.get(label) ?? label;
	};

	for (const { text: line, from } of proseLines(text)) {
		for (const formula of hideCode(line).matchAll(INLINE_FORMULA)) {
			const content = formula[1] ?? '';
			const label = labelOf(content);
			const prefix = label ? PREFIX.exec(label.text)?.[0] : undefined;
			if (!label || prefix === undefined) continue;
			const list = label.text.slice(prefix.length);
			const items = splitList(list).map((item) => renameItem(item, footnotes, rename));
			const start = from + formula.index + 1 + label.from + prefix.length;
			if (items.join(',') !== list) changes.push({ from: start, to: start + list.length, insert: items.join(',') });
		}
	}
	return { changes, cited };
}

/** The names of the footnotes that hold nothing but a link to a note, and what they link to. */
export function noteFootnotes(text: string): { name: string; link: string }[] {
	const footnotes: { name: string; link: string }[] = [];
	for (const { text: line } of proseLines(text)) {
		const [, name, link] = /^\[\^([^\]\s]+)\]:\s*\[\[([^|\]]+)(?:\|[^\]]*)?\]\]/.exec(line) ?? [];
		if (name !== undefined && link !== undefined) footnotes.push({ name, link: link.trim() });
	}
	return footnotes;
}

/** The lines of a note that are not code and not properties, with their place in the note. */
function proseLines(text: string): { text: string; from: number }[] {
	const lines = text.split('\n');
	const prose: { text: string; from: number }[] = [];
	const start = propertiesEnd(lines);
	let from = lines.slice(0, start).reduce((sum, line) => sum + line.length + 1, 0);
	let fence: ReturnType<typeof fenceAt> = null;
	for (const line of lines.slice(start)) {
		if (fence) {
			if (closesFence(line, fence)) fence = null;
		} else {
			fence = fenceAt(line);
			if (!fence) prose.push({ text: line, from });
		}
		from += line.length + 1;
	}
	return prose;
}

/** The line with spaces in place of its inline code. */
function hideCode(line: string): string {
	let hidden = '';
	for (let column = 0; column < line.length; ) {
		const end = line.startsWith('`', column) ? codeEnd(line, column) : column + 1;
		hidden += end > column + 1 ? ' '.repeat(end - column) : line.charAt(column);
		column = end;
	}
	return hidden;
}

/** What stands in the braces of the only `\ref` of a formula. */
function labelOf(content: string): { text: string; from: number } | null {
	const start = content.indexOf('\\ref{');
	if (start < 0 || content.includes('\\ref{', start + 1)) return null;
	const from = start + '\\ref{'.length;
	let depth = 1;
	for (let index = from; index < content.length; index++) {
		const char = content.charAt(index);
		if (char === '{') depth++;
		if (char === '}' && --depth === 0) return { text: content.slice(from, index), from };
	}
	return null;
}

/** Splits at the commas that are not in braces. */
function splitList(list: string): string[] {
	const items: string[] = [];
	let depth = 0;
	let start = 0;
	for (const [index, char] of [...list].entries()) {
		if (char === '{') depth++;
		if (char === '}') depth--;
		if (char === ',' && depth === 0) {
			items.push(list.slice(start, index));
			start = index + 1;
		}
	}
	return [...items, list.slice(start)];
}

/** One item of a citation, with the spaces around it: `1.1`, `1.1~3`, `1^{2.3}`. */
function renameItem(item: string, footnotes: ReadonlySet<string> | null, rename: (label: string) => string): string {
	const [, lead = '', body = '', trail = ''] = /^(\s*)([^]*?)(\s*)$/.exec(item) ?? [];
	const caret = body.indexOf('^');
	const footnote = caret < 0 ? null : body.slice(0, caret).trim();
	if (footnotes ? footnote === null || !footnotes.has(footnote) : footnote !== null) return item;

	const rest = body.slice(caret + 1).trim();
	const hasBraces = footnote !== null && /^\{[^]*\}$/.test(rest);
	const local = hasBraces ? rest.slice(1, -1).trim() : rest;
	const range = rangeOf(local);
	const labels = (range ?? [local]).map(rename);
	const pieces = range ? joinRanges(labels) : labels;
	if (pieces.length === 1 && pieces[0] === local) return item;
	const write = (piece: string): string => (footnote === null ? piece : `${footnote}^${hasBraces ? `{${piece}}` : piece}`);
	return lead + pieces.map(write).join(', ') + trail;
}

/** The labels that a range such as `1.2~4` stands for: 1.2, 1.3 and 1.4. */
function rangeOf(local: string): string[] | null {
	const [, stem, first, last] = /^([^]*?)(\d+)\s*~\s*(\d+)$/.exec(local) ?? [];
	if (stem === undefined || Number(first) > Number(last) || Number(last) - Number(first) > 999) return null;
	const labels: string[] = [];
	for (let number = Number(first); number <= Number(last); number++) labels.push(`${stem}${number}`);
	return labels;
}

/** Writes labels that follow one another as a range again. */
function joinRanges(labels: string[]): string[] {
	const pieces: string[] = [];
	let run: { stem: string; first: number; last: number } | null = null;
	const close = (): void => {
		if (run) pieces.push(run.first === run.last ? `${run.stem}${run.first}` : `${run.stem}${run.first}~${run.last}`);
		run = null;
	};
	for (const label of labels) {
		const [, stem, digits] = /^([^]*?)(\d+)$/.exec(label) ?? [];
		if (stem === undefined) {
			close();
			pieces.push(label);
		} else if (run && run.stem === stem && Number(digits) === run.last + 1) {
			run.last++;
		} else {
			close();
			run = { stem, first: Number(digits), last: Number(digits) };
		}
	}
	close();
	return pieces;
}
