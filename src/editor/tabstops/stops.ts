/**
 * The holes that Tab moves between, as positions in the note.
 *
 * They are kept in the order that Tab visits them. A template inside a hole comes before that
 * hole, so Tab stops at the end of the hole before it goes on to the next one
 * (docs/features.md 2.2).
 */
import { type ChangeDesc, EditorSelection, type SelectionRange } from '@codemirror/state';
import type { Stop } from '../../core/engine/template';

export interface Stops {
	list: readonly Stop[];
	/** Holes that belong to the run being typed. They are replaced after each key. */
	live: { start: number; count: number } | null;
	/** Index of the hole that holds the cursor. */
	current: number;
}

export const NO_STOPS: Stops = { list: [], live: null, current: 0 };

/**
 * Moves the holes along with a change. What is typed at the edge of a hole goes into it, and a
 * hole goes away together with the text around it.
 */
export function mapStops(stops: Stops, changes: ChangeDesc): Stops {
	if (stops.list.length === 0 || changes.empty) return stops;
	const kept = stops.list.map((stop) => !stop.ranges.some((range) => isSwallowed(range, changes)));
	const countKept = (start: number, end: number): number => kept.slice(start, end).filter(Boolean).length;
	const { live, current } = stops;
	return {
		list: stops.list
			.filter((_, index) => kept[index])
			.map((stop) => ({ ...stop, ranges: mapRanges(stop.ranges, changes) })),
		live: live && { start: countKept(0, live.start), count: countKept(live.start, live.start + live.count) },
		current: countKept(0, current),
	};
}

function isSwallowed({ from, to }: { from: number; to: number }, changes: ChangeDesc): boolean {
	let found = false;
	// Changes that touch are not merged, or a hole between two of them would look swallowed.
	changes.iterChangedRanges((start, end) => (found ||= start < from && to < end), true);
	return found;
}

function mapRanges(ranges: Stop['ranges'], changes: ChangeDesc): Stop['ranges'] {
	return ranges.map(({ from, to }) => ({ from: changes.mapPos(from, -1), to: changes.mapPos(to, 1) }));
}

/** Puts the holes of the run being typed in front of the hole that it is typed in. */
export function placeLiveStops(stops: Stops, added: Stop[]): Stops {
	const { start, count } = stops.live ?? { start: stops.current, count: 0 };
	if (count === 0 && added.length === 0) return stops;
	return {
		list: [...stops.list.slice(0, start), ...added, ...stops.list.slice(start + count)],
		live: added.length > 0 ? { start, count: added.length } : null,
		current: start,
	};
}

/** Forgets the holes once the cursor leaves them or stands at the end of the last one. */
export function followSelection(stops: Stops, selection: EditorSelection): Stops {
	if (stops.list.length === 0) return stops;
	const current = stops.list.findIndex((stop) => holds(stop, selection));
	const stop = stops.list[current];
	if (!stop || (current === stops.list.length - 1 && select(stop, 'end').eq(selection))) return NO_STOPS;
	return current === stops.current ? stops : { ...stops, current };
}

/**
 * Where Tab (`1`) or Shift+Tab (`-1`) goes.
 * @param within Only holes in this range count, and not those around the cursor.
 */
export function selectionAt(
	stops: Stops,
	selection: EditorSelection,
	direction: 1 | -1,
	within: { from: number; to: number } | null = null,
): EditorSelection | null {
	// A selected placeholder is kept by going to its end.
	const own = stops.list[stops.current];
	const isLast = stops.current === stops.list.length - 1;
	if (direction > 0 && own && isLast && !(within && selection.main.empty)) return select(own, 'end');
	for (let index = stops.current + direction; index >= 0 && index < stops.list.length; index += direction) {
		const stop = stops.list[index];
		if (!stop) break;
		if (within && (holds(stop, selection) || !isWithin(stop, within))) continue;
		// Inside a hole that surrounds the current one, go to its end.
		const next = holds(stop, selection) ? select(stop, 'end') : select(stop, 'all');
		if (!next.eq(selection)) return next;
	}
	return null;
}

function holds(stop: Stop, selection: EditorSelection): boolean {
	const isInside = (range: SelectionRange): boolean =>
		stop.ranges.some(({ from, to }) => from <= range.from && range.to <= to);
	return selection.ranges.every(isInside);
}

function isWithin(stop: Stop, within: { from: number; to: number }): boolean {
	return stop.ranges.every(({ from, to }) => within.from <= from && to <= within.to);
}

export function select(stop: Stop, part: 'all' | 'end'): EditorSelection {
	return EditorSelection.create(
		stop.ranges.map(({ from, to }) => EditorSelection.range(part === 'all' ? from : to, to)),
	);
}
