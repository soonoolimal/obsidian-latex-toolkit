/** Changes to the text of a note. The numbering and the captions both hand their changes over in this form. */

/** Replaces `from..to` of the note. */
export interface Change {
	from: number;
	to: number;
	insert: string;
}

/** The text with the changes made. They come in the order of the text and do not overlap. */
export function applyChanges(text: string, changes: readonly Change[]): string {
	let result = '';
	let start = 0;
	for (const { from, to, insert } of changes) {
		result += text.slice(start, from) + insert;
		start = to;
	}
	return result + text.slice(start);
}
