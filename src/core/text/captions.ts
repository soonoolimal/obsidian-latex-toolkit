/** Brings the captions of a note into the shape that typing gives them (docs/features.md 6). */
import { closesFence, fenceAt, propertiesEnd } from '../equations/note';
import type { Change } from '../equations/number';
import { nextLineStart } from '../tex/lines';

export interface CaptionClasses {
	/** Classes of the captions in which a line ends with `<br>`. */
	breaks: readonly string[];
	/** Classes of the captions with items such as `(a).`. */
	items: readonly string[];
}

export interface CaptionChanges {
	/** One change for each caption that is not in shape, in the order of the note. */
	changes: Change[];
}

const OPEN = /<span\b([^>]*)>/g;
const TAG = /<span\b[^>]*>|<\/span>/g;
const CLASSES = /\bclass\s*=\s*(?:"([^"]*)"|'([^']*)')/;
const CLOSE = '</span>';
/** A paragraph ends at a line that holds nothing but the marks of a callout. */
const GAP = /\r?\n[ \t>]*(?=\r?\n)/;
/** Spaces after the opening tag, and the line ends there with the marks of a callout behind them. */
const LEADING = /^[ \t]*(?:\r?\n[ \t>]*)*/;
const TRAILING = /[ \t]*(?:\r?\n[ \t>]*)*$/;
const BREAK = /[ \t]*(<br\s*\/?>)[ \t]*/g;
/** A row of a table and a heading are one line each, so a caption in them cannot be put on two. */
const ONE_LINE = /^[\s>]*(?:\||#{1,6}[ \t])/;
const LABEL = /(?:^|\s)\((\d+|[A-Za-z])\)\.(?=\s|$)/g;
/** What may stand behind the last word of a sentence: quotes, brackets, emphasis, the end of a formula or of code, and closing tags. */
const CLOSERS = /(?:["'”’)\]*_$`]|<\/\w+>|[ \t]*<br\s*\/?>)+$/;
const SENTENCE_END = /[.?!:,;。！？…]$/;

export function formatCaptions(text: string, classes: CaptionClasses): CaptionChanges {
	const changes: Change[] = [];
	const skipped = codeLines(text);
	// Tags, labels and line breaks are looked for here, so that none is found in a formula or in code.
	const plain = masked(text);
	const lineEnd = text.includes('\r\n') ? '\r\n' : '\n';
	let done = 0;
	for (const open of plain.matchAll(OPEN)) {
		const start = open.index + open[0].length;
		if (open.index < done || skipped(open.index)) continue;
		const names = classNames(open[1] ?? '');
		const kind = names.some((name) => classes.items.includes(name))
			? 'items'
			: names.some((name) => classes.breaks.includes(name))
				? 'breaks'
				: null;
		const end = kind && closeOf(plain, start);
		if (!kind || end === null) continue;
		done = end;

		const lineStart = text.lastIndexOf('\n', open.index) + 1;
		if (ONE_LINE.test(text.slice(lineStart, open.index))) continue;
		const prefix = nextLineStart(text.slice(lineStart, open.index));
		const content = text.slice(start, end);
		const from = start + (LEADING.exec(content)?.[0].length ?? 0);
		const to = end - (TRAILING.exec(content)?.[0].length ?? 0);
		if (from >= to) continue;
		const body = text.slice(from, to);
		const plainBody = plain.slice(from, to);
		const fixed = `${kind === 'items' ? formatItems(body, plainBody) : withoutSpaces(body, plainBody)}${lineEnd}${prefix}`;
		if (fixed !== content) changes.push({ from: start, to: end, insert: fixed });
	}
	return { changes };
}

/** The caption without the spaces around its `<br>`s. */
function withoutSpaces(body: string, plain: string): string {
	let fixed = '';
	let at = 0;
	for (const found of plain.matchAll(BREAK)) {
		fixed += body.slice(at, found.index) + (found[1] ?? '');
		at = found.index + found[0].length;
	}
	return fixed + body.slice(at);
}

function classNames(attributes: string): string[] {
	const [, double, single] = CLASSES.exec(attributes) ?? [];
	return (double ?? single ?? '').split(/\s+/);
}

/** Where the `</span>` of a span starts whose content starts here. `null` when its paragraph ends first. */
function closeOf(text: string, start: number): number | null {
	const gap = GAP.exec(text.slice(start));
	const paragraph = text.slice(start, gap ? start + gap.index : text.length);
	let depth = 0;
	for (const tag of paragraph.matchAll(TAG)) {
		if (tag[0] !== CLOSE) depth++;
		else if (depth-- === 0) return start + tag.index;
	}
	return null;
}

/** Tells whether a place of the text is in the properties or in a code block. */
function codeLines(text: string): (offset: number) => boolean {
	const lines = text.split('\n');
	const ranges: [number, number][] = [];
	let fence: ReturnType<typeof fenceAt> = null;
	let offset = 0;
	const first = propertiesEnd(lines);
	lines.forEach((line, index) => {
		const end = offset + line.length;
		if (index < first) {
			ranges.push([offset, end]);
		} else if (fence) {
			ranges.push([offset, end]);
			if (closesFence(line, fence)) fence = null;
		} else {
			fence = fenceAt(line);
			if (fence) ranges.push([offset, end]);
		}
		offset = end + 1;
	});
	return (place) => ranges.some(([from, to]) => from <= place && place < to);
}

/** Counts the labels on from the first one, and ends each item with a period. */
function formatItems(body: string, plain: string): string {
	const labels = [...plain.matchAll(LABEL)].map((label) => ({
		name: label[1] ?? '',
		// The match starts at the space in front of the label.
		from: label.index + label[0].indexOf('('),
		to: label.index + label[0].length,
	}));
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

/** The text with its inline formulas and its inline code blanked, at the same length. */
function masked(text: string): string {
	// A formula starts and ends without a space, so two prices in a line are no formula.
	return text.replace(/`+[^`\n]+`+|\$(?=\S)[^$\n]*?(?<=[^\s\\])\$/g, (found) => 'x'.repeat(found.length));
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

/** An item with a period behind its last word, unless a mark ends it already. An empty item stays empty. */
function withPeriod(item: string): string {
	const space = TRAILING.exec(item)?.[0] ?? '';
	const words = item.slice(0, item.length - space.length);
	const sentence = words.replace(CLOSERS, '');
	if (sentence.trim() === '' || SENTENCE_END.test(sentence)) return item;
	// Behind a closing bracket or tag, but in front of a `<br>` that ends the line and of the spaces before it.
	const tail = /[ \t]*(?:<br\s*\/?>)+$/.exec(words)?.[0] ?? '';
	return `${words.slice(0, words.length - tail.length)}.${tail}${space}`;
}

/** What the command tells when it is done. */
export function captionsNotice(captions: number): string {
	if (captions === 0) return 'No captions to fix.';
	return `Fixed ${captions} ${captions === 1 ? 'caption' : 'captions'}.`;
}
