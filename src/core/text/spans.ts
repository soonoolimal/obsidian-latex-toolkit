/**
 * Captions: `<span>`s with a class of `exceptions.BR` or `exceptions.ITEM`. Enter and the command
 * `Format captions` both read them here, so they agree on what a caption is (docs/features.md 6, 18).
 */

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
/** A label such as `(a).` or `(2).`, at the start or after a space. */
export const LABEL = /(?:^|\s)\((\d+|[A-Za-z])\)\.(?=\s|$)/g;

/**
 * Inline code, which ends with as many backticks as it starts with, or an inline formula, which
 * starts and ends without a space. So two prices in a line are no formula.
 */
const CODE_OR_FORMULA = /(?<!`)(`+)(?!`)[^\n]*?(?<!`)\1(?!`)|\$(?=\S)[^$\n]*?(?<=[^\s\\])\$/g;

/**
 * The text with its inline formulas and its inline code blanked, at the same length. Tags, labels
 * and line breaks are looked for in it, so that none is found in a formula or in code.
 */
export function masked(text: string): string {
	return text.replace(CODE_OR_FORMULA, (found) => 'x'.repeat(found.length));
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

/** The label that follows the last one in the text, as `(b).` after `(a).`. `null` without a label, and after `z`. */
export function nextLabel(text: string): string | null {
	const last = [...text.matchAll(LABEL)].pop()?.[1];
	if (last === undefined) return null;
	if (/^\d+$/.test(last)) return `(${Number(last) + 1}).`;
	return /[zZ]/.test(last) ? null : `(${String.fromCharCode(last.charCodeAt(0) + 1)}).`;
}
