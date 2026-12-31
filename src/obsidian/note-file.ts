/** The text of a note is read and written here, where its `\r\n` become `\n` and come back. */
import { type App, MarkdownView, TFile } from 'obsidian';
import { changeLines, withLineFeeds } from '../core/text/line-ends';

export async function readNoteFile(app: App, file: TFile): Promise<string> {
	return withLineFeeds(await app.vault.cachedRead(file));
}

/** What a note holds now: in an open tab it may be ahead of its file. A note that is not there holds nothing. */
export async function readNoteNow(app: App, path: string): Promise<string> {
	for (const leaf of app.workspace.getLeavesOfType('markdown')) {
		if (leaf.view instanceof MarkdownView && leaf.view.file?.path === path) return withLineFeeds(leaf.view.getViewData());
	}
	const file = app.vault.getAbstractFileByPath(path);
	return file instanceof TFile ? readNoteFile(app, file) : '';
}

/**
 * @param change Gets the text of the file as it is now, which may differ from what was read before.
 */
export async function changeNoteFile(app: App, file: TFile, change: (text: string) => string): Promise<void> {
	await app.vault.process(file, (text) => changeLines(text, change));
}
