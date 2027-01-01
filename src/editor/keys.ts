/** What each key does. `null` leaves it to the editor. `input.ts` connects this to the view. */
import type { EditorState, Transaction, TransactionSpec } from '@codemirror/state';
import type { NameTables } from '../core/snippets/table';
import { skipBracket } from './brackets/skip';
import { enterInSpan } from './captions';
import { eraseDollars } from './dollars';
import { eraseInCitation, typeInCitation } from './equations/citation';
import { goToNextCell, leaveEnvironment, matrixAround, startNewRow } from './rows';
import { eraseCharacter, revertConversion, typeCharacter } from './run';
import { tabBack, tabOut } from './tabout';
import { expandCommand, moveToHole } from './tabstops/move';
import { eraseInText, typeInText } from './text';
import { wrapSelection } from './visual';

export type Response = readonly Transaction[] | null;

/** @param from The range that the character replaces. */
export function onCharacter(state: EditorState, from: number, to: number, char: string, tables: NameTables): Response {
	const change =
		typeInCitation(state, from, to, char) ??
		skipBracket(state, char) ??
		wrapSelection(state, char, tables) ??
		typeCharacter(state, from, to, char, tables);
	return change ? [state.update(change)] : typeInText(state, from, to, char, tables.text);
}

export function onBackspace(state: EditorState): Response {
	return respond(state, eraseInCitation(state) ?? eraseCharacter(state) ?? eraseInText(state) ?? eraseDollars(state));
}

export function onUndo(state: EditorState): Response {
	return respond(state, revertConversion(state));
}

export function onTab(state: EditorState, tables: NameTables): Response {
	const change =
		expandCommand(state, tables) ??
		moveToHole(state, 1, matrixAround(state)) ??
		goToNextCell(state) ??
		leaveEnvironment(state) ??
		tabOut(state);
	return respond(state, change);
}

export function onShiftTab(state: EditorState): Response {
	return respond(state, moveToHole(state, -1) ?? tabBack(state));
}

export function onEnter(state: EditorState, tables: NameTables): Response {
	return respond(state, enterInSpan(state, tables.text));
}

export function onShiftEnter(state: EditorState, casesComma: boolean): Response {
	return respond(state, startNewRow(state, casesComma));
}

function respond(state: EditorState, change: TransactionSpec | null): Response {
	return change && [state.update(change)];
}
