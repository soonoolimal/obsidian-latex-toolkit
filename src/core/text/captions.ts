/** Brings the captions of a note into the shape that typing gives them (docs/features.md 6). */
import { closesFence, codeEnd, fenceAt, propertiesEnd } from '../equations/note';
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
const GAP = /\n[ \t>]*(?=\n)/;
/** Spaces after the opening tag, and the line ends there with the marks of a callout behind them. */
const LEADING = /^[ \t]*(?:\n[ \t>]*)*/;
const TRAILING = /[ \t]*(?:\n[ \t>]*)*$/;
const BREAK = /[ \t]*(<br\s*\/?>)[ \t]*/g;
const LABEL = /(?:^|\s)\((\d+|[A-Za-z])\)\.(?=\s|$)/g;
/** What may stand behind the last word of a sentence: quotes, brackets, emphasis and closing tags. */
const CLOSERS = /(?:["'”’)\]*_]|<\/\w+>|<br\s*\/?>)+$/;
const SENTENCE_END = /[.?!:,;。！？…]$/;

export function formatCaptions(text: string, classes: CaptionClasses): CaptionChanges {
	const changes: Change[] = [];
	const skipped = codeLines(text);
	let done = 0;
	for (const open of text.matchAll(OPEN)) {
		const start = open.index + open[0].length;
		if (open.index < done || skipped(open.index)) continue;
		const names = classNames(open[1] ?? '');
		const kind = names.some((name) => classes.items.includes(name))
			? 'items'
			: names.some((name) => classes.breaks.includes(name))
				? 'breaks'
				: null;
		const end = kind && closeOf(text, start);
		if (!kind || end === null) continue;
		done = end;

		const lineStart = text.lastIndexOf('\n', open.index) + 1;
		const prefix = nextLineStart(text.slice(lineStart, open.index));
		const content = text.slice(start, end);
		const body = content.replace(LEADING, '').replace(TRAILING, '');
		if (body === '') continue;
		const fixed = `${kind === 'items' ? formatItems(body) : body.replace(BREAK, '$1')}\n${prefix}`;
		if (fixed !== content) changes.push({ from: start, to: end, insert: fixed });
	}
	return { changes };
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

/** Tells whether a place of the text is in the properties, in a code block or in inline code. */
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
			else for (const [from, to] of inlineCode(line)) ranges.push([offset + from, offset + to]);
		}
		offset = end + 1;
	});
	return (place) => ranges.some(([from, to]) => from <= place && place < to);
}

function inlineCode(line: string): [number, number][] {
	const found: [number, number][] = [];
	for (let at = line.indexOf('`'); at >= 0; ) {
		const end = codeEnd(line, at);
		found.push([at, end]);
		at = line.indexOf('`', end);
	}
	return found;
}

/** Counts the labels on from the first one, and ends each item with a period. */
function formatItems(body: string): string {
	const labels = [...masked(body).matchAll(LABEL)].map((label) => ({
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

/** The text with its inline formulas and its code blanked, so that nothing in them reads as a label. */
function masked(text: string): string {
	return text.replace(/\$[^$\n]+\$|`[^`\n]+`/g, (found) => 'x'.repeat(found.length));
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
	// Behind a closing bracket or tag, but in front of a `<br>` that ends the line.
	const tail = /(?:<br\s*\/?>)+$/.exec(words)?.[0] ?? '';
	return `${words.slice(0, words.length - tail.length)}.${tail}${space}`;
}

/** What the command tells when it is done. */
export function captionsNotice(captions: number): string {
	if (captions === 0) return 'No captions to fix.';
	return `Fixed ${captions} ${captions === 1 ? 'caption' : 'captions'}.`;
}
