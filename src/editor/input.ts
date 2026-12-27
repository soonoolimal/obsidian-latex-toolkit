/** Connects the engine to the keys. */
import { type EditorState, type Extension, Prec, type TransactionSpec } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';
import type { NameTables } from '../core/snippets/table';
import { eraseCharacter, revertConversion, runField, typeCharacter } from './run';

/** @param getTables Returns `null` while there is no valid snippets.js. */
export function snippetInput(getTables: () => NameTables | null): Extension {
	const onKey = (edit: (state: EditorState, tables: NameTables) => TransactionSpec | null) => (view: EditorView) => {
		const tables = getTables();
		return tables !== null && apply(view, edit(view.state, tables));
	};
	return [
		runField,
		Prec.highest([
			EditorView.inputHandler.of((view, from, to, text) => {
				const tables = getTables();
				return tables !== null && !isComposing(view) && apply(view, typeCharacter(view.state, from, to, text, tables));
			}),
			keymap.of([
				{ key: 'Backspace', run: onKey(eraseCharacter) },
				{ key: 'Mod-z', run: onKey(revertConversion) },
			]),
		]),
	];
}

/** While an input method puts together a character, as in Hangul, nothing else may touch the text. */
function isComposing(view: EditorView): boolean {
	return view.composing || view.compositionStarted;
}

function apply(view: EditorView, change: TransactionSpec | null): boolean {
	if (!change || view.state.readOnly || isComposing(view)) return false;
	view.dispatch(change);
	return true;
}
