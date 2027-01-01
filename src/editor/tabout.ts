// Ported from artisticat1/obsidian-latex-suite@1.14.7 (src/features/tabout.ts), MIT, Copyright (c)
// 2022 artisticat1. Modified: keeps to the callout or the list item when it goes to a new line.
/** Tab goes behind the next closing bracket, and from the end of a formula to the text behind it. */
import { EditorSelection, type EditorState, type TransactionSpec } from '@codemirror/state';
import { beforeLastOpening, behindNextClosing } from '../core/tex/tabout';
import { spacesAtEnd } from '../core/tex/tokens';
import { dropQuoteMarks, nextLineStart, quoteDepth, quotePrefixLength } from '../core/text/lines';
import { findFormula, type Formula } from './context';
import { getSession } from './session';

export function tabOut(state: EditorState): TransactionSpec | null {
	const place = placeAtCursor(state);
	if (!place) return null;
	const { formula, source, pos } = place;
	const target = behindNextClosing(source, pos);
	if (target !== null) return moveTo(formula.from + target);

	const isAtEnd = dropQuoteMarks(source.slice(pos), formula.quoteDepth).trim() === '';
	if (!isAtEnd || !formula.close) return null;
	return isOneLine(state, formula) ? moveTo(formula.close.to) : goBelow(state, formula, formula.close.to);
}

/**
 * The template of a block formula ends right behind its `$$`. Text goes on in the line below.
 * @param target Where the next hole is.
 */
export function leaveBlock(state: EditorState, target: EditorSelection): TransactionSpec | null {
	const { formula } = placeAtCursor(state) ?? {};
	const end = formula?.close?.to;
	if (!formula || end !== target.main.head || !target.main.empty || isOneLine(state, formula)) return null;
	const isLineOver = state.sliceDoc(end, state.doc.lineAt(end).to).trim() === '';
	return isLineOver ? goBelow(state, formula, end) : null;
}

export function tabBack(state: EditorState): TransactionSpec | null {
	const place = placeAtCursor(state);
	if (!place) return null;
	const { formula, source, pos } = place;
	const target = beforeLastOpening(source, pos);
	if (target !== null) return moveTo(formula.from + target);
	const isAtStart = dropQuoteMarks(source.slice(0, pos), formula.quoteDepth).trim() === '';
	return isAtStart ? moveTo(formula.open.from) : null;
}

function isOneLine(state: EditorState, { open, close }: Formula): boolean {
	return state.doc.lineAt(open.from).to >= (close?.to ?? state.doc.length);
}

/** To the line under a block formula. Makes one when the note, the callout or the list item ends there. */
function goBelow(state: EditorState, formula: Formula, end: number): TransactionSpec {
	const opening = state.doc.lineAt(formula.open.from);
	const start = nextLineStart(opening.text.slice(0, formula.open.from - opening.from));
	const closing = state.doc.lineAt(end);
	const spaces = trailingSpaces(state, formula);
	const changes: { from: number; to: number; insert: string }[] = spaces ? [{ ...spaces, insert: '' }] : [];
	let target = closing.to + 1;
	const below = closing.number < state.doc.lines ? state.doc.line(closing.number + 1) : null;
	const place = below && startWithin(below.text, start);
	if (!below || !place) {
		changes.push({ from: closing.to, to: closing.to, insert: `\n${start}` });
		target += start.length;
	} else {
		if (place.isEmpty && below.text !== start) changes.push({ from: below.from, to: below.to, insert: start });
		target += place.isEmpty ? start.length : place.length;
	}
	const removed = spaces ? spaces.to - spaces.from : 0;
	return { ...moveTo(target - removed), ...(changes.length > 0 && { changes, userEvent: 'input' }) };
}

/**
 * Where the text of a line begins, or `null` when the line is outside of the callout or list item.
 * @param start What a line in it starts with.
 */
function startWithin(line: string, start: string): { length: number; isEmpty: boolean } | null {
	const depth = quoteDepth(start);
	const marks = quotePrefixLength(line, depth);
	const indent = start.slice(quotePrefixLength(start, depth));
	const isEmpty = line.slice(marks).trim() === '';
	if (quoteDepth(line) < depth || !(isEmpty || line.startsWith(indent, marks))) return null;
	return { length: marks + indent.length, isEmpty };
}

/**
 * Spaces at the end of the line that the cursor leaves. The marks of a callout stay, and so does
 * the indentation of a line that holds nothing else.
 */
function trailingSpaces(state: EditorState, formula: Formula): { from: number; to: number } | null {
	const line = state.doc.lineAt(state.selection.main.to);
	const marks = line.from < formula.from ? 0 : quotePrefixLength(line.text, formula.quoteDepth);
	const text = line.text.slice(marks);
	const from = line.to - (text.trim() === '' ? 0 : spacesAtEnd(text));
	return from < line.to ? { from, to: line.to } : null;
}

/** `pos` and `source` begin behind the opening dollars. */
function placeAtCursor(state: EditorState): { formula: Formula; source: string; pos: number } | null {
	const { main, ranges } = state.selection;
	// What Tab selected stays, as if the cursor were behind it.
	if (ranges.length > 1 || !(main.empty || getSession(state).isAtHole)) return null;
	const formula = findFormula(state, main.to);
	return formula && { formula, source: state.sliceDoc(formula.from, formula.to), pos: main.to - formula.from };
}

function moveTo(pos: number): TransactionSpec {
	return { selection: EditorSelection.cursor(pos), userEvent: 'select', scrollIntoView: true };
}
