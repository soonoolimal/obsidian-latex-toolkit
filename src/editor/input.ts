/** Connects the engine to the keys. */
import { type EditorState, type Extension, Prec } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';
import type { NameTables } from '../core/snippets/table';
import { bracketMeasure, type MeasureBrackets } from './brackets/resize';
import { onBackspace, onCharacter, onEnter, onShiftEnter, onShiftTab, onTab, onUndo, type Response } from './keys';
import { session } from './session';
import type { ItemOptions } from './text';
import { holeMarks } from './tabstops/marks';

/** What the keys depend on. The functions are asked at each key, so that a change works at once. */
export interface InputOptions {
	/** Returns `null` while there is no valid snippets.js. */
	getTables(): NameTables | null;
	measureBrackets: MeasureBrackets;
	/** Whether Shift+Enter puts a comma after the condition in `cases`. */
	getCasesComma(): boolean;
	/** What Enter does in a caption with items. */
	getItemOptions(): ItemOptions;
}

export function snippetInput({ getTables, measureBrackets, getCasesComma, getItemOptions }: InputOptions): Extension {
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
				{ key: 'Enter', run: (view) => apply(view, (state, tables) => onEnter(state, tables, getItemOptions())) },
				{ key: 'Shift-Enter', run: (view) => apply(view, (state) => onShiftEnter(state, getCasesComma())) },
				{ key: 'Tab', run: (view) => apply(view, onTab), shift: (view) => apply(view, onShiftTab) },
			]),
		]),
	];
}

/** While an input method puts together a character, as in Hangul, nothing else may touch the text. */
function isComposing(view: EditorView): boolean {
	return view.composing || view.compositionStarted;
}
