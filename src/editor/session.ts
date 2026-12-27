/** What the plugin remembers while you type: the letters at each cursor, and the holes to visit. */
import { invertedEffects } from '@codemirror/commands';
import {
	type ChangeDesc,
	type EditorSelection,
	type EditorState,
	type Extension,
	StateEffect,
	StateField,
	type Transaction,
} from '@codemirror/state';
import type { Cells } from '../core/engine/space';
import type { Stop } from '../core/engine/template';
import type { NameTable } from '../core/snippets/table';
import { followSelection, mapStops, NO_STOPS, placeLiveStops, type Stops } from './tabstops/stops';

/** What the engine needs to know about a position in a formula. */
export interface Place {
	table: NameTable;
	/** The formula up to the position. */
	source: string;
	/** The current line up to the position, after the `> ` marks of a callout. */
	line: string;
	cells: Cells;
}

interface Typed {
	/** The letters as typed. */
	typed: string;
	/** What stands in the note for them, from this position. */
	text: string;
	from: number;
	/** The selection, as positions in `text`. They differ while a placeholder is selected. */
	anchor: number;
	cursor: number;
}

/** The letters typed in a formula at one cursor without a space, and what they turned into. */
export interface Run extends Typed {
	kind: 'formula';
	/** How many of the letters were already in the note. They have been left alone, so they stay. */
	literal: number;
	/** Scripts and a space that were right before the letters, and may change with them. `text` holds them too. */
	lead: string;
	/** What was before the lead when the run began. It cannot change without ending the run. */
	place: Place;
	/** Whether the last key added a letter, and did not erase one. */
	growing: boolean;
	/** Whether the cursor is where names stay as typed, as in the hole of `\text{}`. */
	closed: boolean;
}

/** A name in text that has just been replaced, such as `mk`. */
export interface TextRun extends Typed {
	kind: 'text';
}

export type AnyRun = Run | TextRun;

export interface Session {
	/** One for each cursor, or empty. Moving a cursor or changing anything else ends them. */
	runs: readonly AnyRun[];
	stops: Stops;
	/** Whether the plugin put the selection where it is, and not the user. */
	isAtHole: boolean;
}

export interface Update {
	/** Positions are those after the change. */
	runs: readonly AnyRun[];
	/** The holes in the new text. */
	stops: Stop[];
	/** Whether they replace the holes of the runs so far. */
	continues: boolean;
}

export const updateSession = StateEffect.define<Update>();

/** Brings the holes back after undo and redo. */
const restoreStops = StateEffect.define<Stops>({ map: mapStops });

/** The `userEvent` of moving to a hole. */
export const SELECT_HOLE = 'select.hole';

const EMPTY: Session = { runs: [], stops: NO_STOPS, isAtHole: false };

export const sessionField = StateField.define<Session>({
	create: () => EMPTY,
	update(session, transaction) {
		if (!transaction.docChanged && !transaction.selection && transaction.effects.length === 0) return session;

		let stops = mapStops(session.stops, transaction.changes);
		let runs: readonly AnyRun[] | null = null;
		let isAtHole = transaction.isUserEvent(SELECT_HOLE);
		for (const effect of transaction.effects) {
			if (effect.is(updateSession)) {
				runs = effect.value.runs;
				isAtHole = true;
				stops = placeLiveStops(effect.value.continues ? stops : { ...stops, live: null }, effect.value.stops);
			} else if (effect.is(restoreStops)) {
				stops = effect.value;
			}
		}
		runs ??= continueRuns(session.runs, transaction);
		if (runs.length === 0 && stops.live) stops = { ...stops, live: null };
		stops = followSelection(stops, transaction.state.selection);
		isAtHole ||= session.isAtHole && !transaction.docChanged && !transaction.selection;
		return { runs, stops, isAtHole };
	},
});

const rememberStops = invertedEffects.of((transaction) => {
	const before = transaction.startState.field(sessionField).stops;
	const changed = transaction.effects.some((effect) => effect.is(updateSession) || effect.is(restoreStops));
	return changed ? [restoreStops.of({ ...before, live: null })] : [];
});

export const session: Extension = [sessionField, rememberStops];

/** Keeps the runs when the editor itself inserted the typed character. */
function continueRuns(runs: readonly AnyRun[], transaction: Transaction): readonly AnyRun[] {
	if (runs.length === 0) return runs;
	const next = transaction.docChanged ? extendRuns(runs, transaction) : runs;
	return areAtCursors(next, transaction.state.selection) ? next : [];
}

function extendRuns(runs: readonly AnyRun[], transaction: Transaction): readonly Run[] {
	const inserted = insertedCharacter(transaction);
	if (inserted === null) return [];
	const extended: Run[] = [];
	for (const run of runs) {
		if (run.kind === 'text' || run.closed || run.anchor !== run.cursor) return [];
		extended.push({
			...run,
			typed: run.typed + inserted,
			text: insertAt(run.text, run.cursor, inserted),
			from: mapStart(run.from, transaction.changes),
			anchor: run.cursor + 1,
			cursor: run.cursor + 1,
			growing: true,
		});
	}
	return extended;
}

const mapStart = (from: number, changes: ChangeDesc): number => changes.mapPos(from, -1);

/** The character that was typed at every cursor, if nothing else changed. */
function insertedCharacter(transaction: Transaction): string | null {
	if (!transaction.isUserEvent('input.type') || transaction.isUserEvent('input.type.compose')) return null;
	const cursors = transaction.startState.selection.ranges.map((range) => range.head);
	const inserted: string[] = [];
	transaction.changes.iterChanges((from, to, _newFrom, _newTo, text) => {
		if (from === to && from === cursors[inserted.length]) inserted.push(text.toString());
		else inserted.push('');
	});
	const [character = ''] = inserted;
	const isSame = inserted.length === cursors.length && inserted.every((text) => text === character);
	return isSame && /^[!-~]$/.test(character) ? character : null;
}

export function areAtCursors(runs: readonly AnyRun[], selection: EditorSelection): boolean {
	return (
		runs.length === selection.ranges.length &&
		selection.ranges.every((range, index) => {
			const run = runs[index];
			return run && range.anchor === run.from + run.anchor && range.head === run.from + run.cursor;
		})
	);
}

export function insertAt(text: string, position: number, inserted: string): string {
	return text.slice(0, position) + inserted + text.slice(position);
}

export function getSession(state: EditorState): Session {
	return state.field(sessionField, false) ?? EMPTY;
}
