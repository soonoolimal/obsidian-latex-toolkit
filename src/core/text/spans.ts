/** `<span>`s in text in which Enter does not just end the line: captions and their items (docs/features.md 6). */

const SPAN = /<span\b([^>]*)>|<\/span>/g;
const CLASSES = /\bclass\s*=\s*(?:"([^"]*)"|'([^']*)')/;
/** A label such as `(a).` or `(2).`, at the start or after a space. */
const LABEL = /(?:^|\s)\((\d+|[A-Za-z])\)\.(?=\s|$)/g;
/** What ends a sentence, or leads on to the next line. */
const ENDS_SENTENCE = /[.?!:]$/;

export interface OpenSpan {
	classes: string[];
	/** Where its content starts in the text. */
	start: number;
}

/** The spans that are still open at the end of the text, the outermost first. */
export function openSpans(text: string): OpenSpan[] {
	const open: OpenSpan[] = [];
	for (const tag of text.matchAll(SPAN)) {
		const attributes = tag[1];
		if (attributes === undefined) {
			open.pop();
			continue;
		}
		const [, double, single] = CLASSES.exec(attributes) ?? [];
		open.push({ classes: (double ?? single ?? '').split(/\s+/), start: tag.index + tag[0].length });
	}
	return open;
}

/** Where the span ends that is open at the start of the text: at its `</span>`, or else at the end of the text. */
export function spanEnd(text: string): number {
	let depth = 0;
	for (const tag of text.matchAll(SPAN)) {
		if (tag[1] !== undefined) depth++;
		else if (depth === 0) return tag.index;
		else depth--;
	}
	return text.length;
}

/** The label that follows the last one in the text, as `(b).` after `(a).`. `null` without a label, and after `z`. */
export function nextLabel(text: string): string | null {
	const last = [...text.matchAll(LABEL)].pop()?.[1];
	if (last === undefined) return null;
	if (/^\d+$/.test(last)) return `(${Number(last) + 1}).`;
	return /[zZ]/.test(last) ? null : `(${String.fromCharCode(last.charCodeAt(0) + 1)}).`;
}

/** Whether an item still needs its period. An empty one does: the period waits behind the cursor. */
export function needsPeriod(item: string): boolean {
	return !ENDS_SENTENCE.test(item.trimEnd());
}
