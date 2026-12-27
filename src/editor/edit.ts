/** Builds the change that replaces what stands at each cursor. */
import { EditorSelection, type EditorState, type StateEffect, type TransactionSpec } from '@codemirror/state';
import type { Rendered } from '../core/engine/render';
import { shiftStops, type Stop } from '../core/engine/template';
import { type Run, updateSession } from './session';

export interface Edit {
	/** The old text, and its range. The range may go on behind the text, to replace a selection. */
	text: string;
	from: number;
	to: number;
	rendered: Pick<Rendered, 'text' | 'anchor' | 'cursor' | 'stops'>;
	/** What to remember. The position is not adjusted yet to the edits before it. */
	run: Run | null;
}

export interface EditOptions {
	userEvent: string;
	/** Whether the edits go on with the runs that are remembered now, and so replace their holes. */
	continues: boolean;
}

export function replaceTexts(state: EditorState, edits: Edit[], options: EditOptions): TransactionSpec {
	let shift = 0;
	const changes = [];
	const ranges = [];
	const runs: Run[] = [];
	const stops: Stop[] = [];
	for (const edit of edits) {
		const { rendered } = edit;
		const from = edit.from + shift;
		ranges.push(EditorSelection.range(from + rendered.anchor, from + rendered.cursor));
		if (edit.run) runs.push({ ...edit.run, from });
		// The same hole at several cursors is one hole.
		shiftStops(rendered.stops, from).forEach((stop, index) => {
			const known = stops[index];
			if (known) known.ranges.push(...stop.ranges);
			else stops.push(stop);
		});
		const change = difference(edit);
		changes.push(change);
		shift += change.insert.length - (change.to - change.from);
	}
	const effect: StateEffect<unknown> = updateSession.of({
		runs: runs.length === edits.length ? runs : [],
		stops,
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
function difference({ from, to, text: before, rendered }: Edit): { from: number; to: number; insert: string } {
	const after = rendered.text;
	const shortest = Math.min(before.length, after.length);
	let head = 0;
	while (head < shortest && before[head] === after[head]) head++;
	let tail = 0;
	const isWhole = to === from + before.length;
	while (isWhole && tail < shortest - head && before[before.length - 1 - tail] === after[after.length - 1 - tail]) tail++;
	return { from: from + head, to: to - tail, insert: after.slice(head, after.length - tail) };
}
