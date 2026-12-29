/** The command that numbers the formulas of a note and keeps their citations in step. */
import type { EditorView } from '@codemirror/view';
import { type App, getLinkpath, type MarkdownView, Notice, TFile } from 'obsidian';
import { missingCitations, noteFootnotes, renameCitations } from '../../core/equations/citations';
import { applyChanges, type Change, type Numbering, numberNote, type Unclosed } from '../../core/equations/number';
import { numberingNotice, unclosedNotice } from '../../core/equations/report';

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
		plan = planOf(editor.state.doc.toString(), byHeadings);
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
		file && (isRenamed || numbering.repeated.length > 0)
			? await renameElsewhere(app, file, numbering.renamed)
			: { citations: 0, notes: 0, cited: new Set<string>(), failed: [] };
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
	});
	new Notice(report, NOTICE_TIME);
}

/** What the command does to a note. */
interface Plan {
	numbering: Numbering;
	/** The changes to formulas and citations, in the order of the note. */
	changes: Change[];
	/** Number of citations that change. */
	citations: number;
	/** The labels that the note cites. */
	cited: Set<string>;
	/** Lines of the citations that name no formula once the note has changed. */
	missing: number[];
}

function planOf(text: string, byHeadings: boolean): Plan | Unclosed {
	const numbering = numberNote(text, byHeadings);
	if ('unclosed' in numbering) return numbering;
	const here = renameCitations(text, numbering.renamed, null, true);
	// A citation cannot stand in a block formula. Should one look as if it did, the formula wins.
	const citations = here.changes.filter(({ from, to }) => !numbering.changes.some((change) => from < change.to && change.from < to));
	const changes = [...numbering.changes, ...citations].sort((one, other) => one.from - other.from);
	const missing = missingCitations(applyChanges(text, changes));
	return { numbering, changes, citations: citations.length, cited: here.cited, missing };
}

/** Reading view has no editor to change, so the file is written, if there is anything to change. */
async function changeFile(app: App, file: TFile, byHeadings: boolean): Promise<Plan | Unclosed> {
	const made = { plan: planOf(await app.vault.cachedRead(file), byHeadings) };
	if ('unclosed' in made.plan || made.plan.changes.length === 0) return made.plan;
	// The file may have changed since it was read.
	await app.vault.process(file, (text) => {
		const plan = planOf(text, byHeadings);
		made.plan = plan;
		return 'changes' in plan ? applyChanges(text, plan.changes) : text;
	});
	return made.plan;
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
