// Ported from artisticat1/obsidian-latex-suite@1.14.7 (src/features/tabout.ts), MIT, Copyright (c)
// 2022 artisticat1. Modified: keeps to the callout or the list item when it goes to a new line.
/** Tab goes behind the next closing bracket, and from the end of a formula to the text behind it. */
import { EditorSelection, type EditorState, type TransactionSpec } from '@codemirror/state';
import { dropQuoteMarks, nextLineStart, quoteDepth, quotePrefixLength } from '../core/tex/lines';
import { beforeLastOpening, behindNextClosing } from '../core/tex/tabout';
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
	const isOneLine = state.doc.lineAt(formula.open.from).to >= formula.close.to;
	return isOneLine ? moveTo(formula.close.to) : goBelow(state, formula, formula.close.to);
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

/** To the line under a block formula. Makes one when the note ends there. */
function goBelow(state: EditorState, formula: Formula, end: number): TransactionSpec {
	const opening = state.doc.lineAt(formula.open.from);
	const start = nextLineStart(opening.text.slice(0, formula.open.from - opening.from));
	const closing = state.doc.lineAt(end);
	const spaces = trailingSpaces(state, formula);
	const changes: { from: number; to: number; insert: string }[] = spaces ? [{ ...spaces, insert: '' }] : [];
	let target = closing.to + 1;
	if (closing.number === state.doc.lines) {
		changes.push({ from: closing.to, to: closing.to, insert: `\n${start}` });
		target += start.length;
	} else {
		const below = state.doc.line(closing.number + 1);
		const marks = quotePrefixLength(below.text, formula.quoteDepth);
		if (quoteDepth(below.text) === quoteDepth(start)) {
			const isEmpty = below.text.slice(marks).trim() === '';
			if (isEmpty && below.text !== start) changes.push({ from: below.from, to: below.to, insert: start });
			target += isEmpty ? start.length : marks;
		}
	}
	const removed = spaces ? spaces.to - spaces.from : 0;
	return { ...moveTo(target - removed), ...(changes.length > 0 && { changes, userEvent: 'input' }) };
}

/** Spaces at the end of the line that the cursor leaves. The marks of a callout stay. */
function trailingSpaces(state: EditorState, formula: Formula): { from: number; to: number } | null {
	const line = state.doc.lineAt(state.selection.main.to);
	const marks = line.from < formula.from ? 0 : quotePrefixLength(line.text, formula.quoteDepth);
	const from = line.from + marks + line.text.slice(marks).trimEnd().length;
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
