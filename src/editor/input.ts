/** Connects the engine to the keys. */
import { type EditorState, type Extension, Prec, type TransactionSpec } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';
import type { NameTables } from '../core/snippets/table';
import { skipBracket } from './brackets/skip';
import { eraseCharacter, revertConversion, typeCharacter } from './run';
import { session } from './session';
import { holeMarks } from './tabstops/marks';
import { expandCommand, moveToHole } from './tabstops/move';

type Edit = (state: EditorState, tables: NameTables) => TransactionSpec | null;

/** @param getTables Returns `null` while there is no valid snippets.js. */
export function snippetInput(getTables: () => NameTables | null): Extension {
	/** Applies the first edit that has something to do. */
	const apply = (view: EditorView, ...edits: Edit[]): boolean => {
		const tables = getTables();
		if (!tables || view.state.readOnly || isComposing(view)) return false;
		for (const edit of edits) {
			const change = edit(view.state, tables);
			if (!change) continue;
			view.dispatch(change);
			return true;
		}
		return false;
	};
	return [
		session,
		holeMarks,
		Prec.highest([
			EditorView.inputHandler.of((view, from, to, text) =>
				apply(
					view,
					(state) => skipBracket(state, text),
					(state, tables) => typeCharacter(state, from, to, text, tables),
				),
			),
			keymap.of([
				{ key: 'Backspace', run: (view) => apply(view, eraseCharacter) },
				{ key: 'Mod-z', run: (view) => apply(view, revertConversion) },
				{
					key: 'Tab',
					run: (view) => apply(view, expandCommand, (state) => moveToHole(state, 1)),
					shift: (view) => apply(view, (state) => moveToHole(state, -1)),
				},
			]),
		]),
	];
}

/** While an input method puts together a character, as in Hangul, nothing else may touch the text. */
function isComposing(view: EditorView): boolean {
	return view.composing || view.compositionStarted;
}
