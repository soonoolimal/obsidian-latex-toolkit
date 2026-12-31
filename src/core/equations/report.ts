/** What the notice says after the formulas of a note were numbered. */

export interface NumberingReport {
	/** Number of formulas that have a number. */
	count: number;
	/** Whether anything in the note changed. */
	changed: boolean;
	/** Number of citations that changed in this note, and in other notes. */
	citations: number;
	citationsElsewhere: number;
	/** Number of other notes whose citations changed. */
	notes: number;
	/** Lines of the formulas that share a line with text. */
	shared: number[];
	/** Labels that more than one formula had, and that are cited. */
	repeated: string[];
	/** Other notes that could not be written. */
	failed: string[];
	/** Lines of the citations that name a number that no formula has. */
	missing: number[];
	/** Lines of the citations that name a number that no formula had, and that one has now. */
	stale: number[];
	/** Other notes with such citations. */
	staleNotes: string[];
}

export function unclosedNotice(line: number): string {
	return `The $$ on line ${line} is never closed. No equation was numbered.`;
}

export function numberingNotice(report: NumberingReport): string {
	const { count, changed, citations, citationsElsewhere, notes, shared, repeated, failed, missing, stale, staleNotes } = report;
	const lines: string[] = [];
	if (count === 0) lines.push('This note has no equations to number.');
	else if (changed) lines.push(`Numbered ${plural(count, 'equation')}.`);
	else lines.push(`${count === 1 ? 'The equation has its number' : `All ${count} equations have their numbers`} already.`);

	const here = citations > 0 ? `${plural(citations, 'citation')} in this note` : '';
	const elsewhere = citationsElsewhere > 0 ? `${here ? citationsElsewhere : plural(citationsElsewhere, 'citation')} in ${plural(notes, 'other note')}` : '';
	if (here || elsewhere) lines.push(`Updated ${[here, elsewhere].filter(Boolean).join(' and ')}.`);

	for (const label of repeated) {
		lines.push(`More than one equation had the number ${label}. Its citations now point to the first one.`);
	}
	const sharedLines = [...new Set(shared)];
	if (shared.length === 1) lines.push(`Skipped the equation on line ${shared[0]}: it shares a line with text.`);
	if (shared.length > 1) {
		const where = `${sharedLines.length === 1 ? 'line' : 'lines'} ${sharedLines.join(', ')}`;
		lines.push(`Skipped ${shared.length} equations that share a line with text: ${where}.`);
	}
	for (const path of failed) lines.push(`Could not update the citations in ${path}.`);
	if (missing.length === 1) lines.push(`A citation on line ${missing[0]} names a number that no equation has.`);
	if (missing.length > 1) lines.push(`Citations on lines ${missing.join(', ')} name numbers that no equation has.`);
	if (stale.length === 1) lines.push(`A citation on line ${stale[0]} named a number that no equation had. An equation has it now.`);
	if (stale.length > 1) lines.push(`Citations on lines ${stale.join(', ')} named numbers that no equation had. Equations have them now.`);
	for (const path of staleNotes) lines.push(`A citation in ${path} named a number that no equation had. An equation has it now.`);
	return lines.join('\n');
}

function plural(count: number, word: string): string {
	return `${count} ${word}${count === 1 ? '' : 's'}`;
}
