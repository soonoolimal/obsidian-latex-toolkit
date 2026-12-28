/** The command that numbers the formulas of a note and keeps their citations in step. */
import type { EditorView } from '@codemirror/view';
import { type App, type Editor, getLinkpath, Notice, TFile } from 'obsidian';
import { noteFootnotes, renameCitations } from '../../core/equations/citations';
import { applyChanges, numberNote } from '../../core/equations/number';
import { numberingNotice, unclosedNotice } from '../../core/equations/report';

/** How long the notice stays, in ms. It may have several lines. */
const NOTICE_TIME = 8000;

/**
 * The note in the editor changes in one step, so one undo takes it back. Citations in other notes
 * are written to their files, and undo does not reach them.
 *
 * @param byHeadings Whether the numbers follow the headings, as in `1.2.3`, or count through the note.
 */
export async function numberEquations(app: App, editor: Editor, file: TFile | null, byHeadings: boolean): Promise<void> {
	const view = (editor as { cm?: EditorView }).cm;
	if (!view) return;
	const text = view.state.doc.toString();
	const numbering = numberNote(text, byHeadings);
	if ('unclosed' in numbering) {
		new Notice(unclosedNotice(numbering.unclosed));
		return;
	}

	const here = renameCitations(text, numbering.renamed, null);
	// A citation cannot stand in a block formula. Should one look as if it did, the formula wins.
	const citations = here.changes.filter(({ from, to }) => !numbering.changes.some((change) => from < change.to && change.from < to));
	const changes = [...numbering.changes, ...citations];
	if (changes.length > 0) view.dispatch({ changes, userEvent: 'input' });

	const isRenamed = [...numbering.renamed].some(([before, after]) => before !== after);
	const elsewhere =
		file && (isRenamed || numbering.repeated.length > 0)
			? await renameElsewhere(app, file, numbering.renamed)
			: { citations: 0, notes: 0, cited: new Set<string>(), failed: [] };
	const report = numberingNotice({
		count: numbering.count,
		changed: changes.length > 0,
		citations: citations.length,
		citationsElsewhere: elsewhere.citations,
		notes: elsewhere.notes,
		shared: numbering.shared,
		repeated: numbering.repeated.filter((label) => here.cited.has(label) || elsewhere.cited.has(label)),
		failed: elsewhere.failed,
	});
	new Notice(report, NOTICE_TIME);
}

interface Elsewhere {
	citations: number;
	notes: number;
	/** The labels of this note's formulas that other notes cite. */
	cited: Set<string>;
	failed: string[];
}

/** Other notes cite a formula of this one as `$\ref{eq:1^{2.3}}$`, with the footnote `[^1]: [[This note]]`. */
async function renameElsewhere(app: App, file: TFile, renamed: ReadonlyMap<string, string>): Promise<Elsewhere> {
	const result: Elsewhere = { citations: 0, notes: 0, cited: new Set(), failed: [] };
	const rename = (path: string, text: string): ReturnType<typeof renameCitations> => {
		const names = noteFootnotes(text)
			.filter(({ link }) => app.metadataCache.getFirstLinkpathDest(getLinkpath(link), path)?.path === file.path)
			.map(({ name }) => name);
		return names.length > 0 ? renameCitations(text, renamed, new Set(names)) : { changes: [], cited: new Set() };
	};

	for (const [path, links] of Object.entries(app.metadataCache.resolvedLinks)) {
		const other = app.vault.getAbstractFileByPath(path);
		if (path === file.path || !(file.path in links) || !(other instanceof TFile) || other.extension !== 'md') continue;
		try {
			const { changes, cited } = rename(path, await app.vault.cachedRead(other));
			for (const label of cited) result.cited.add(label);
			if (changes.length === 0) continue;
			// The file may have changed since it was read.
			let count = 0;
			await app.vault.process(other, (text) => {
				const again = rename(path, text);
				count = again.changes.length;
				return applyChanges(text, again.changes);
			});
			result.citations += count;
			if (count > 0) result.notes++;
		} catch {
			result.failed.push(path);
		}
	}
	return result;
}
