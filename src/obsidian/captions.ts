/** The command that brings the captions of a note into shape. */
import type { EditorView } from '@codemirror/view';
import { type App, type MarkdownView, Notice } from 'obsidian';
import { applyChanges } from '../core/equations/number';
import { captionsNotice, formatCaptions } from '../core/text/captions';
import type { CaptionClasses } from '../core/text/spans';

/**
 * While a note is edited, it changes in the editor in one step, so one undo takes it back. In
 * reading view its file is changed.
 */
export async function runFormatCaptions(app: App, view: MarkdownView, classes: CaptionClasses): Promise<void> {
	const editor = view.getMode() === 'source' ? (view.editor as { cm?: EditorView }).cm : undefined;
	const { file } = view;
	let count = 0;
	if (editor) {
		const { changes } = formatCaptions(editor.state.doc.toString(), classes);
		if (changes.length > 0) editor.dispatch({ changes, userEvent: 'input' });
		count = changes.length;
	} else if (file) {
		const read = formatCaptions(await app.vault.cachedRead(file), classes);
		count = read.changes.length;
		// The file may have changed since it was read.
		if (count > 0) {
			await app.vault.process(file, (text) => {
				const { changes } = formatCaptions(text, classes);
				count = changes.length;
				return applyChanges(text, changes);
			});
		}
	} else {
		return;
	}
	new Notice(captionsNotice(count));
}
