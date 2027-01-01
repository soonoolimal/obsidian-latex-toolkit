/**
 * Captions: `<span>`s with a class of `exceptions.BR` or `exceptions.ITEM`. Enter and the command
 * `Format captions in current file` both read them here, so they agree on what a caption is
 * (docs/features.md 6, 18).
 */

import { withoutInlines } from '../text/inline';
import { readNote } from '../text/note';

export interface CaptionClasses {
	/** Classes of the captions in which a line ends with `<br>`. */
	breaks: readonly string[];
	/** Classes of the captions with items such as `(a).`. */
	items: readonly string[];
}

export type CaptionKind = 'break' | 'item';

/** An opening `<span>` with its attributes, or a closing one. */
export const SPAN_TAG = /<span\b([^>]*)>|<\/span>/g;
const CLASSES = /\bclass\s*=\s*(?:"([^"]*)"|'([^']*)')/;
/** What may be a label, such as `(a).` or `(2).`: at the start or after a space, with a space behind it. */
const LABEL = /(?:^|\s)\((\d+|[A-Za-z])\)\.(?=\s|$)/g;
/** What an item may hold besides its text: spaces, line ends with the marks of a callout behind them, and `<br>`s. */
export const NO_TEXT = /[ \t]|\n(?:[ \t]*>)*|<br\s*\/?>/g;
/** What stands on a line that ends a paragraph: nothing but the marks of a callout. */
const BLANK = '[ \\t>]*';
export const BLANK_LINE = new RegExp(`^${BLANK}$`);
/** Such a line in a text. A caption does not go past it. */
export const PARAGRAPH_END = new RegExp(`\\n${BLANK}(?=\\n)`);
/** A link to a note. Its name may hold spaces, and so what looks like a label: `[[Proof (a). First part]]`. */
const NOTE_LINK = /\[\[[^\]\n]*\]\]/g;

/**
 * The text with its formulas, its inline code and its links to notes blanked, at the same length.
 * Tags, labels and line breaks are looked for in it, so that none is found in one of those.
 */
export function masked(text: string): string {
	const lines = text.split('\n').map((line) => withoutInlines(line).replace(NOTE_LINK, (link) => 'x'.repeat(link.length)));
	for (const part of readNote(text).parts) {
		if (part.kind !== 'formula') continue;
		for (let index = part.firstLine; index <= part.lastLine; index++) {
			const line = lines[index] ?? '';
			const from = index === part.firstLine ? part.from : 0;
			const to = index === part.lastLine ? part.to : line.length;
			lines[index] = line.slice(0, from) + 'x'.repeat(to - from) + line.slice(to);
		}
	}
	return lines.join('\n');
}

/** The kind of caption that a `<span>` with these attributes is. With classes of both kinds, it has items. */
export function captionKind(attributes: string, classes: CaptionClasses): CaptionKind | null {
	const [, double, single] = CLASSES.exec(attributes) ?? [];
	const names = (double ?? single ?? '').split(/\s+/);
	if (names.some((name) => classes.items.includes(name))) return 'item';
	return names.some((name) => classes.breaks.includes(name)) ? 'break' : null;
}

export interface OpenCaption {
	kind: CaptionKind;
	/** What it holds up to the end of the text, with formulas and code blanked. */
	content: string;
}

/** The innermost caption that is still open at the end of the text. */
export function openCaption(text: string, classes: CaptionClasses): OpenCaption | null {
	const plain = masked(text);
	const open: ({ kind: CaptionKind; start: number } | null)[] = [];
	for (const tag of plain.matchAll(SPAN_TAG)) {
		const attributes = tag[1];
		if (attributes === undefined) {
			open.pop();
			continue;
		}
		const kind = captionKind(attributes, classes);
		open.push(kind && { kind, start: tag.index + tag[0].length });
	}
	const caption = open.reverse().find((span) => span !== null);
	return caption ? { kind: caption.kind, content: plain.slice(caption.start) } : null;
}

/** Tells whether nothing but spaces and the marks of a callout stand between the start of the line and this place. */
export function startsLine(text: string, at: number): boolean {
	let start = at;
	while (start > 0 && /[ \t>]/.test(text.charAt(start - 1))) start--;
	return start === 0 || text.charAt(start - 1) === '\n';
}

export interface Label {
	name: string;
	/** Where it starts and ends, from the bracket to the period. */
	from: number;
	to: number;
}

/**
 * The labels of a caption. A label opens an item: the text of the item follows it, or it stands
 * at the start of a line, where Enter puts the next one. So `(b).` is no label where it ends a
 * sentence, as in `the same as (b).`
 *
 * @param plain What the caption holds, with formulas and code blanked.
 */
export function labelsOf(plain: string): Label[] {
	const found = [...plain.matchAll(LABEL)].map((label) => {
		// The match starts at the space in front of the label.
		const from = label.index + label[0].indexOf('(');
		return { name: label[1] ?? '', from, to: label.index + label[0].length };
	});
	return found.filter(({ from, to }, index) => {
		const item = plain.slice(to, found[index + 1]?.from ?? plain.length);
		return item.replace(NO_TEXT, '') !== '' || startsLine(plain, from);
	});
}

/** The label that follows the last one in the text, as `(b).` after `(a).`. `null` without a label, and after `z`. */
export function nextLabel(text: string): string | null {
	const last = labelsOf(text).pop()?.name;
	if (last === undefined) return null;
	if (/^\d+$/.test(last)) return `(${Number(last) + 1}).`;
	return /[zZ]/.test(last) ? null : `(${String.fromCharCode(last.charCodeAt(0) + 1)}).`;
}
