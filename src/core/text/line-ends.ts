/**
 * The core reads a note with `\n` at the end of each line, as the editor holds it. A file may
 * have `\r\n` there. Whoever reads or writes a file passes it through here, so nothing else has
 * to know of `\r`.
 */

/** The text with `\n` at the end of each line. */
export function withLineFeeds(text: string): string {
	return text.replace(/\r\n/g, '\n');
}

/**
 * Changes the text of a file and keeps the `\r\n` at the end of its lines. A file that mixes
 * both kinds has `\r\n` throughout once something in it changes.
 *
 * @param change Gets the text with `\n` at the end of each line.
 */
export function changeLines(text: string, change: (text: string) => string): string {
	if (!text.includes('\r\n')) return change(text);
	const before = withLineFeeds(text);
	const after = change(before);
	return after === before ? text : after.replace(/\n/g, '\r\n');
}
