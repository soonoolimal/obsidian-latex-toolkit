/**
 * Resizes the brackets around an edit, in the same step (docs/features.md 3).
 *
 * The engine writes a run as if the brackets never changed. Their size is worked out on top of
 * that after each key, so when `(\frac` goes back to `(fra`, the bracket goes back with it.
 */
import { type EditorState, Facet } from '@codemirror/state';
import { enlargeBrackets, type FixedSize, fixBrackets, type Replacement } from '../../core/engine/brackets';
import type { Range } from '../../core/tex/pairs';
import { findFormula, type Formula } from '../context';
import type { Around, Edit } from '../edit';
import { type AnyRun, getSession, type Resized } from '../session';

/** Finds the fixed size that is closest to what `\left` picks in a formula like `\left(x\right)`. */
export type MeasureBrackets = (formula: string, kind: Formula['kind']) => FixedSize | null;

/** Without it, `\left...\right` stays around a brace. */
export const bracketMeasure = Facet.define<MeasureBrackets, MeasureBrackets>({
	combine: ([measure]) => measure ?? (() => null),
});

/** A part of a formula after the edits, with every bracket as it was when the runs began. */
interface Segment {
	/** Where it starts in the formula. */
	at: number;
	text: string;
	/** What it replaces in the note. */
	from: number;
	to: number;
	/** The edit that it comes from, or `null` for what stands around the edits. */
	edit: Edit | null;
	/** Whether it is a bracket whose size has changed since. */
	isResized: boolean;
}

/** Makes the brackets around tall commands grow, while the commands are being typed. */
export function enlargeAround(state: EditorState, edits: Edit[]): { edits: Edit[]; around: Around[] } {
	const { resized } = getSession(state);
	const next = new Map<Edit, Edit>();
	const around: Around[] = [];
	for (const formula of formulasOf(state, edits)) {
		const segments = split(state, formula, edits, resized);
		const source = segments.map(({ text }) => text).join('');
		const touched = segments.flatMap(({ at, text, edit }) => {
			if (edit === null) return [];
			// Scripts in front of the letters have been typed before.
			const lead = edit.run?.kind === 'formula' && text.startsWith(edit.run.lead) ? edit.run.lead.length : 0;
			return [{ from: at + lead, to: at + text.length }];
		});
		const replacements = enlargeBrackets(source, touched);
		for (const segment of segments) {
			const inside = replacementsIn(segment, replacements);
			if (segment.edit) next.set(segment.edit, resizeIn(segment.edit, inside));
			else around.push(...resizeOutside(segment, inside));
		}
	}
	return { edits: edits.map((edit) => next.get(edit) ?? edit), around };
}

/** Gives the `\left...\right` around a new brace a fixed size. */
export function fixAround(state: EditorState, { from, to }: Range): Around[] {
	const formula = findFormula(state, from);
	if (!formula) return [];
	const measure = state.facet(bracketMeasure);
	const place = { from: from - formula.from, to: to - formula.from };
	const source = state.sliceDoc(formula.from, formula.to);
	return fixBrackets(source, place, (tex) => measure(tex, formula.kind)).map((replacement) => ({
		from: formula.from + replacement.from,
		to: formula.from + replacement.to,
		insert: replacement.insert,
		was: null,
	}));
}

/** The text of a run and its cursor, with every bracket as it was when the run began. */
export function beforeResizing({ from, text, cursor }: AnyRun, resized: readonly Resized[]): { text: string; cursor: number } {
	const replacements = resized
		.map((item) => ({ from: item.from - from, to: item.to - from, insert: item.was }))
		.filter((item) => item.from >= 0 && item.to <= text.length);
	return { text: replaceAll(text, replacements), cursor: mapThrough(replacements, cursor) };
}

function formulasOf(state: EditorState, edits: Edit[]): Formula[] {
	const found = new Map<number, Formula>();
	for (const { from } of edits) {
		const formula = findFormula(state, from);
		if (formula) found.set(formula.from, formula);
	}
	return [...found.values()];
}

function split(state: EditorState, formula: Formula, edits: Edit[], resized: readonly Resized[]): Segment[] {
	const isInside = ({ from, to }: Range): boolean => formula.from <= from && to <= formula.to;
	const parts: Omit<Segment, 'at'>[] = edits.map((edit) => ({
		from: edit.from,
		to: edit.to,
		text: edit.rendered.text,
		edit,
		isResized: false,
	}));
	for (const { from, to, was } of resized) {
		if (edits.some((edit) => edit.from <= from && to <= edit.to)) continue;
		parts.push({ from, to, text: was, edit: null, isResized: true });
	}

	const segments: Segment[] = [];
	let at = 0;
	let end = formula.from;
	const add = (part: Omit<Segment, 'at'>): void => {
		segments.push({ ...part, at });
		at += part.text.length;
		end = part.to;
	};
	const addPlain = (to: number): void => {
		if (to > end) add({ from: end, to, text: state.sliceDoc(end, to), edit: null, isResized: false });
	};
	// An edit without old text may stand right in front of a bracket.
	for (const part of parts.filter(isInside).sort((a, b) => a.from - b.from || a.to - b.to)) {
		addPlain(part.from);
		add(part);
	}
	addPlain(formula.to);
	return segments;
}

/** Positions are those in the segment. */
function replacementsIn({ at, text, edit }: Segment, replacements: Replacement[]): Replacement[] {
	return replacements
		.filter(({ from, to }) => (edit === null ? at <= from : at < to) && from < at + text.length)
		.map(({ from, to, insert }) => ({
			from: Math.max(from - at, 0),
			to: Math.min(to - at, text.length),
			// The space behind a `\mid` may belong to the run that follows.
			insert: at <= from ? insert : '',
		}))
		.sort((a, b) => a.from - b.from);
}

function resizeIn(edit: Edit, replacements: Replacement[]): Edit {
	if (replacements.length === 0) return edit;
	const { rendered, run } = edit;
	const map = (pos: number): number => mapThrough(replacements, pos);
	const mapRange = ({ from, to }: Range): Range => ({ from: map(from), to: map(to) });
	const text = replaceAll(rendered.text, replacements);
	const anchor = map(rendered.anchor);
	const cursor = map(rendered.cursor);
	const others = rendered.others.map(mapRange);
	return {
		...edit,
		rendered: {
			text,
			anchor,
			cursor,
			others,
			stops: rendered.stops.map((stop) => ({ ...stop, ranges: stop.ranges.map(mapRange) })),
		},
		run: run && { ...run, text, anchor, cursor, others },
		resized: replacements.map(({ from, to, insert }) => {
			const start = map(from);
			return { from: start, to: start + insert.length, was: rendered.text.slice(from, to) };
		}),
	};
}

function resizeOutside({ from, to, text, isResized }: Segment, replacements: Replacement[]): Around[] {
	if (isResized && replacements.length === 0) return [{ from, to, insert: text, was: null }];
	return replacements.map((replacement) => ({
		from: isResized ? from : from + replacement.from,
		to: isResized ? to : from + replacement.to,
		insert: replacement.insert,
		was: text.slice(replacement.from, replacement.to),
	}));
}

function replaceAll(text: string, replacements: Replacement[]): string {
	let result = '';
	let end = 0;
	for (const { from, to, insert } of replacements) {
		result += text.slice(end, from) + insert;
		end = to;
	}
	return result + text.slice(end);
}

/** What stands right in front of a bracket stays in front of it, and what stands behind stays behind. */
function mapThrough(replacements: Replacement[], pos: number): number {
	let shift = 0;
	for (const { from, to, insert } of replacements) {
		if (from < pos) shift += insert.length - (Math.min(to, pos) - from);
	}
	return pos + shift;
}
