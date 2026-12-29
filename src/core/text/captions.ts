/** Brings the captions of a note into the shape that typing gives them (docs/features.md 18). */
import { closesFence, fenceAt, propertiesEnd } from '../equations/note';
import type { Change } from '../equations/number';
import { isCalloutTitle, nextLineStart } from '../tex/lines';
import { type CaptionClasses, captionKind, labelsOf, masked, NO_TEXT, SPAN_TAG, startsLine } from './spans';

export interface CaptionChanges {
	/** One change for each caption that is not in shape, in the order of the note. */
	changes: Change[];
}

const CLOSE = '</span>';
/** A paragraph ends at a line that holds nothing but the marks of a callout. */
const GAP = /\n[ \t>]*(?=\n)/;
/** Spaces after the opening tag, and the line ends there with the marks of a callout behind them. */
const LEADING = /^[ \t]*(?:\n[ \t>]*)*/;
const TRAILING = /[ \t]*(?:\n[ \t>]*)*$/;
const BREAK = /<br\s*\/?>/g;
const SPACE = /[ \t]/;
/** A row of a table and a heading are one line each, so a caption in them cannot be put on two. */
const ONE_LINE = /^[\s>]*(?:\||#{1,6}[ \t])/;
/** What stands behind the text of an item: nothing that is text. The period of the item goes in front of it. */
const TAIL = new RegExp(`(?:${NO_TEXT.source})*$`);
/** An item that ends with `(b)` alone on a line, or holds nothing else: a period behind it would make a label of it. */
const BARE_LABEL = /(?:^|\n)[ \t>]*\((?:\d+|[A-Za-z])\)$/;
/** What may stand behind the last word of a sentence: quotes, brackets, emphasis, the end of a formula or of code, and closing tags. */
const CLOSERS = /(?:["'”’)\]*_$`]|<\/\w+>|[ \t]*<br\s*\/?>)+$/;
const SENTENCE_END = /[.?!:,;。！？…]$/;

export function formatCaptions(text: string, classes: CaptionClasses): CaptionChanges {
	const changes: Change[] = [];
	const plain = withoutCode(masked(text), text);
	let done = 0;
	/** The caption before this one: where its `</span>` starts, and what the line of that starts with. */
	let last = { end: -1, prefix: '' };
	for (const open of plain.matchAll(SPAN_TAG)) {
		const attributes = open[1];
		if (attributes === undefined || open.index < done) continue;
		const start = open.index + open[0].length;
		const kind = captionKind(attributes, classes);
		const end = kind && closeOf(plain, start);
		if (!kind || end === null) continue;
		done = end;

		const lineStart = text.lastIndexOf('\n', open.index) + 1;
		const before = text.slice(lineStart, open.index);
		// The title of a callout is one line too.
		if (ONE_LINE.test(before) || isCalloutTitle(before)) continue;
		// On the line where the caption before it closes, the line starts as that one makes it start.
		const prefix = lineStart <= last.end ? last.prefix : nextLineStart(before);
		const content = text.slice(start, end);
		const from = start + (LEADING.exec(content)?.[0].length ?? 0);
		const to = end - (TRAILING.exec(content)?.[0].length ?? 0);
		if (from >= to) continue;
		last = { end, prefix };
		const body = text.slice(from, to);
		const plainBody = plain.slice(from, to);
		const fixed = `${kind === 'item' ? formatItems(body, plainBody) : withoutSpaces(body, plainBody)}\n${prefix}`;
		if (fixed !== content) changes.push({ from: start, to: end, insert: fixed });
	}
	return { changes };
}

/** The caption without the spaces around its `<br>`s. The spaces that start a line stay: they indent it. */
function withoutSpaces(body: string, plain: string): string {
	let fixed = '';
	let at = 0;
	for (const found of plain.matchAll(BREAK)) {
		let from = found.index;
		while (from > at && SPACE.test(plain.charAt(from - 1))) from--;
		if (startsLine(plain, from)) from = found.index;
		let to = found.index + found[0].length;
		while (SPACE.test(plain.charAt(to))) to++;
		fixed += body.slice(at, from) + found[0];
		at = to;
	}
	return fixed + body.slice(at);
}

/** Where the `</span>` of a span starts whose content starts here. `null` when its paragraph ends first. */
function closeOf(text: string, start: number): number | null {
	const gap = GAP.exec(text.slice(start));
	const paragraph = text.slice(start, gap ? start + gap.index : text.length);
	let depth = 0;
	for (const tag of paragraph.matchAll(SPAN_TAG)) {
		if (tag[0] !== CLOSE) depth++;
		else if (depth-- === 0) return start + tag.index;
	}
	return null;
}

/**
 * The masked text with the lines of the properties and of the code blocks blanked too. No tag is
 * found there, and a blank line ends a paragraph: a caption that runs into a code block is not closed.
 */
function withoutCode(plain: string, text: string): string {
	const lines = text.split('\n');
	const first = propertiesEnd(lines);
	let fence: ReturnType<typeof fenceAt> = null;
	return plain
		.split('\n')
		.map((line, index) => {
			if (index >= first && !fence) {
				fence = fenceAt(lines[index] ?? '');
				if (!fence) return line;
			} else if (fence && closesFence(lines[index] ?? '', fence)) {
				fence = null;
			}
			return ' '.repeat(line.length);
		})
		.join('\n');
}

/** Counts the labels on from the first one, and ends each item with a period. */
function formatItems(body: string, plain: string): string {
	const labels = labelsOf(plain);
	const names = inOrder(labels.map(({ name }) => name));
	let fixed = '';
	let at = 0;
	labels.forEach(({ from, to }, index) => {
		const next = labels[index + 1]?.from ?? body.length;
		fixed += `${body.slice(at, from)}(${names[index] ?? ''}).${withPeriod(body.slice(to, next))}`;
		at = next;
	});
	return fixed + body.slice(at);
}

/** The names counted on from the first. They stay as they are when they are of several kinds, or run past `z`. */
function inOrder(names: string[]): string[] {
	const first = names[0] ?? '';
	const kindOf = (name: string): string => (/\d/.test(name) ? 'number' : name === name.toLowerCase() ? 'small' : 'capital');
	if (names.some((name) => kindOf(name) !== kindOf(first))) return names;
	if (kindOf(first) === 'number') return names.map((_, index) => String(Number(first) + index));
	const last = first.charCodeAt(0) + names.length - 1;
	if (last > (kindOf(first) === 'small' ? 'z' : 'Z').charCodeAt(0)) return names;
	return names.map((_, index) => String.fromCharCode(first.charCodeAt(0) + index));
}

/**
 * An item with a period behind its last word, unless a mark ends it already. An empty item stays
 * empty. An item that ends with a block formula stays too: the period would stand below the formula.
 */
function withPeriod(item: string): string {
	const tail = TAIL.exec(item)?.[0] ?? '';
	const sentence = item.slice(0, item.length - tail.length);
	// The period goes behind a closing bracket or tag.
	const last = sentence.replace(CLOSERS, '');
	if (last.trim() === '' || SENTENCE_END.test(last) || sentence.endsWith('$$') || BARE_LABEL.test(sentence)) return item;
	return `${sentence}.${tail}`;
}

/** What the command tells when it is done. */
export function captionsNotice(captions: number): string {
	if (captions === 0) return 'No captions to fix.';
	return `Fixed ${captions} ${captions === 1 ? 'caption' : 'captions'}.`;
}
