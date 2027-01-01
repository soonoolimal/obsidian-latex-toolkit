/** The command that brings the captions of a note into shape. */
import type { EditorView } from '@codemirror/view';
import { type App, type MarkdownView, Notice } from 'obsidian';
import { captionsNotice, formatCaptions } from '../core/captions/format';
import type { CaptionClasses } from '../core/captions/spans';
import { applyChanges } from '../core/text/changes';
import { changeNoteFile, readNoteFile } from './note-file';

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
		count = formatCaptions(await readNoteFile(app, file), classes).changes.length;
		if (count > 0) {
			await changeNoteFile(app, file, (note) => {
				const { changes } = formatCaptions(note, classes);
				count = changes.length;
				return applyChanges(note, changes);
			});
		}
	} else {
		return;
	}
	new Notice(captionsNotice(count));
}
