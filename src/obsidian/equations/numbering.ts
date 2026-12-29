/** The command that numbers the formulas of a note and keeps their citations in step. */
import type { EditorView } from '@codemirror/view';
import { type App, getLinkpath, type MarkdownView, Notice, TFile } from 'obsidian';
import { noteFootnotes, renameCitations } from '../../core/equations/citations';
import { applyChanges, type Unclosed } from '../../core/equations/number';
import { type Plan, planNumbering } from '../../core/equations/plan';
import { numberingNotice, unclosedNotice } from '../../core/equations/report';
import { changeNoteFile, readNoteFile } from '../note-file';

/** How long the notice stays, in ms. It may have several lines. */
const NOTICE_TIME = 8000;

/**
 * While a note is edited, it changes in the editor in one step, so one undo takes it back and the
 * cursor keeps its place. In reading view its file is changed. Citations in other notes are
 * written to their files, and undo does not reach them.
 *
 * @param byHeadings Whether the numbers follow the headings, as in `1.2.3`, or count through the note.
 */
export async function numberEquations(app: App, view: MarkdownView, byHeadings: boolean): Promise<void> {
	const editor = view.getMode() === 'source' ? (view.editor as { cm?: EditorView }).cm : undefined;
	const { file } = view;
	let plan: Plan | Unclosed | undefined;
	if (editor) {
		plan = planNumbering(editor.state.doc.toString(), byHeadings);
		if ('changes' in plan && plan.changes.length > 0) editor.dispatch({ changes: plan.changes, userEvent: 'input' });
	} else if (file) {
		plan = await changeFile(app, file, byHeadings);
	}
	if (!plan) return;
	if ('unclosed' in plan) {
		new Notice(unclosedNotice(plan.unclosed));
		return;
	}

	const { numbering } = plan;
	const isRenamed = [...numbering.renamed].some(([before, after]) => before !== after);
	const elsewhere =
		file && (isRenamed || numbering.repeated.length > 0 || plan.taken.size > 0)
			? await renameElsewhere(app, file, numbering.renamed, plan.taken)
			: { citations: 0, notes: 0, cited: new Set<string>(), failed: [], stale: [] };
	const cited = plan.cited;
	const report = numberingNotice({
		count: numbering.count,
		changed: numbering.changes.length > 0,
		citations: plan.citations,
		citationsElsewhere: elsewhere.citations,
		notes: elsewhere.notes,
		shared: numbering.shared,
		repeated: numbering.repeated.filter((label) => cited.has(label) || elsewhere.cited.has(label)),
		failed: elsewhere.failed,
		missing: plan.missing,
		stale: plan.stale,
		staleNotes: elsewhere.stale,
	});
	new Notice(report, NOTICE_TIME);
}

/** Reading view has no editor to change, so the file is written, if there is anything to change. */
async function changeFile(app: App, file: TFile, byHeadings: boolean): Promise<Plan | Unclosed> {
	const made = { plan: planNumbering(await readNoteFile(app, file), byHeadings) };
	if ('unclosed' in made.plan || made.plan.changes.length === 0) return made.plan;
	await changeNoteFile(app, file, (note) => {
		const plan = planNumbering(note, byHeadings);
		made.plan = plan;
		return 'changes' in plan ? applyChanges(note, plan.changes) : note;
	});
	return made.plan;
}

interface Elsewhere {
	citations: number;
	notes: number;
	/** The labels of this note's formulas that other notes cite. */
	cited: Set<string>;
	failed: string[];
	/** The notes with a citation of a number that no formula had, and that one has now. */
	stale: string[];
}

/**
 * Other notes cite a formula of this one as `$\ref{eq:1^{2.3}}$`, with the footnote `[^1]: [[This note]]`.
 *
 * @param taken The numbers that no formula had and that one has now.
 */
async function renameElsewhere(
	app: App,
	file: TFile,
	renamed: ReadonlyMap<string, string>,
	taken: ReadonlySet<string>,
): Promise<Elsewhere> {
	const result: Elsewhere = { citations: 0, notes: 0, cited: new Set(), failed: [], stale: [] };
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
			const { changes, cited } = rename(path, await readNoteFile(app, other));
			for (const label of cited) result.cited.add(label);
			if ([...cited].some((label) => taken.has(label))) result.stale.push(path);
			if (changes.length === 0) continue;
			let count = 0;
			await changeNoteFile(app, other, (text) => {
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
