/** The file of a note is read and written here, where its `\r\n` become `\n` and come back. */
import type { App, TFile } from 'obsidian';
import { changeLines, withLineFeeds } from '../core/text/line-ends';

export async function readNoteFile(app: App, file: TFile): Promise<string> {
	return withLineFeeds(await app.vault.cachedRead(file));
}

/**
 * @param change Gets the text of the file as it is now, which may differ from what was read before.
 */
export async function changeNoteFile(app: App, file: TFile, change: (text: string) => string): Promise<void> {
	await app.vault.process(file, (text) => changeLines(text, change));
}
