/** Connects the engine to the keys. */
import { type EditorState, type Extension, Prec } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';
import type { NameTables } from '../core/snippets/table';
import { bracketMeasure, type MeasureBrackets } from './brackets/resize';
import { onBackspace, onCharacter, onShiftEnter, onShiftTab, onTab, onUndo, type Response } from './keys';
import { session } from './session';
import { holeMarks } from './tabstops/marks';

/** @param getTables Returns `null` while there is no valid snippets.js. */
export function snippetInput(getTables: () => NameTables | null, measureBrackets: MeasureBrackets): Extension {
	const apply = (view: EditorView, respond: (state: EditorState, tables: NameTables) => Response): boolean => {
		const tables = getTables();
		if (!tables || view.state.readOnly || isComposing(view)) return false;
		const response = respond(view.state, tables);
		if (response) view.dispatch(response);
		return response !== null;
	};
	return [
		session,
		bracketMeasure.of(measureBrackets),
		holeMarks,
		Prec.highest([
			EditorView.inputHandler.of((view, from, to, text) =>
				apply(view, (state, tables) => onCharacter(state, from, to, text, tables)),
			),
			keymap.of([
				{ key: 'Backspace', run: (view) => apply(view, onBackspace) },
				{ key: 'Mod-z', run: (view) => apply(view, onUndo) },
				{ key: 'Shift-Enter', run: (view) => apply(view, onShiftEnter) },
				{ key: 'Tab', run: (view) => apply(view, onTab), shift: (view) => apply(view, onShiftTab) },
			]),
		]),
	];
}

/** While an input method puts together a character, as in Hangul, nothing else may touch the text. */
function isComposing(view: EditorView): boolean {
	return view.composing || view.compositionStarted;
}
