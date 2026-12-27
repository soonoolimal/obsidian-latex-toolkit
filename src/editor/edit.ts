/** Builds the change that replaces what stands at each cursor. */
import { EditorSelection, type EditorState, type StateEffect, type TransactionSpec } from '@codemirror/state';
import type { Replacement } from '../core/engine/brackets';
import type { Rendered } from '../core/engine/render';
import { type FilledTemplate, shiftStops, type Stop } from '../core/engine/template';
import { type AnyRun, type Resized, updateSession } from './session';

export interface Edit {
	/** The old text, and its range. The range may go on behind the text, to replace a selection. */
	text: string;
	from: number;
	to: number;
	rendered: Pick<Rendered, 'text' | 'anchor' | 'cursor' | 'stops'> & { others: Stop['ranges'] };
	/** What to remember. The position is not adjusted yet to the edits before it. */
	run: AnyRun | null;
	/** The brackets in the new text whose size has changed. */
	resized?: readonly Resized[];
}

/** A change next to the edits, to the size of a bracket. */
export interface Around extends Replacement {
	/** What stood there when the run began, or `null` when there is no need to remember it. */
	was: string | null;
}

/** Types a character over the selection, for the cursors that have nothing else to do. */
export function insertPlainly({ from, to }: Pick<Edit, 'from' | 'to'>, char: string): Edit {
	return { from, to, text: '', rendered: plain(char), run: null };
}

/** Text with the cursor behind it. */
export function plain(text: string): Edit['rendered'] {
	return { text, anchor: text.length, cursor: text.length, others: [], stops: [] };
}

/** A template with its first hole selected. */
export function atFirstHole({ text, stops }: FilledTemplate): Edit['rendered'] {
	const [first = { from: text.length, to: text.length }, ...others] = stops[0]?.ranges ?? [];
	return { text, stops, anchor: first.from, cursor: first.to, others };
}

export interface EditOptions {
	userEvent: string;
	/** Whether the edits go on with the runs that are remembered now, and so replace their holes. */
	continues: boolean;
	around?: readonly Around[];
}

export function replaceTexts(state: EditorState, edits: Edit[], options: EditOptions): TransactionSpec {
	let shift = 0;
	const changes: Replacement[] = [];
	const ranges = [];
	const runs: AnyRun[] = [];
	const stops: Stop[] = [];
	const resized: Resized[] = [];
	const change = ({ from, to, insert }: Replacement): void => {
		if (state.sliceDoc(from, to) !== insert) changes.push({ from, to, insert });
		shift += insert.length - (to - from);
	};
	// An edit without old text may stand right in front of a bracket.
	const steps = [...edits, ...(options.around ?? [])].sort((a, b) => a.from - b.from || a.to - b.to);
	for (const edit of steps) {
		const from = edit.from + shift;
		if ('insert' in edit) {
			if (edit.was !== null) resized.push({ from, to: from + edit.insert.length, was: edit.was });
			change(edit);
			continue;
		}
		const { rendered } = edit;
		for (const hole of [{ from: rendered.anchor, to: rendered.cursor }, ...rendered.others]) {
			ranges.push(EditorSelection.range(from + hole.from, from + hole.to));
		}
		if (edit.run) runs.push({ ...edit.run, from });
		// The same hole at several cursors is one hole.
		shiftStops(rendered.stops, from).forEach((stop, index) => {
			const known = stops[index];
			if (known) known.ranges.push(...stop.ranges);
			else stops.push(stop);
		});
		for (const item of edit.resized ?? []) resized.push({ ...item, from: from + item.from, to: from + item.to });
		change(difference(edit));
	}
	const effect: StateEffect<unknown> = updateSession.of({
		runs: runs.length === edits.length ? runs : [],
		stops,
		resized,
		continues: options.continues,
	});
	return {
		changes,
		selection: EditorSelection.create(ranges, state.selection.mainIndex),
		effects: effect,
		userEvent: options.userEvent,
		scrollIntoView: true,
	};
}

/** Touches only what differs. */
function difference({ from, to, text: before, rendered }: Edit): Replacement {
	const after = rendered.text;
	const shortest = Math.min(before.length, after.length);
	let head = 0;
	while (head < shortest && before[head] === after[head]) head++;
	let tail = 0;
	const isWhole = to === from + before.length;
	while (isWhole && tail < shortest - head && before[before.length - 1 - tail] === after[after.length - 1 - tail]) tail++;
	return { from: from + head, to: to - tail, insert: after.slice(head, after.length - tail) };
}
