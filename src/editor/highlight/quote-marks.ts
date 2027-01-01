/** Block formulas in a quote (docs/features.md 8.4). */
import type { EditorState } from '@codemirror/state';
import { Decoration, EditorView } from '@codemirror/view';
import { isCalloutTitle, quoteDepth, quotePrefixLength } from '../../core/text/lines';
import type { FindMarks } from './marks';

const MARK = 'latex-toolkit-quote-mark';
const LAST_LINE = 'latex-toolkit-quote-formula-end';

/**
 * Hides the `> ` in front of the lines.
 *
 * Live Preview hides these marks on every line of a quote but the one with the cursor. In a
 * formula, though, it takes them for a part of the formula from the second line on.
 */
export const hideQuoteMarks: FindMarks = (state, { kind, open, close, to, quoteDepth: depth }) => {
	if (kind !== 'block' || depth === 0 || isInCallout(state, open.from)) return [];
	const marks = [];
	const last = state.doc.lineAt(close?.to ?? to).number;
	for (let number = state.doc.lineAt(open.from).number + 1; number <= last; number++) {
		const line = state.doc.line(number);
		const length = quotePrefixLength(line.text, depth);
		if (length === 0) break;
		const hasCursor = state.selection.ranges.some((range) => range.from <= line.to && range.to >= line.from);
		if (!hasCursor) marks.push(Decoration.mark({ class: MARK }).range(line.from, line.from + length));
	}
	return marks;
};

/** Marks the line where Live Preview puts the drawn formula. */
export const markLastLine: FindMarks = (state, { kind, close, quoteDepth: depth }) =>
	kind === 'block' && depth > 0 && close ? [Decoration.line({ class: LAST_LINE }).range(state.doc.lineAt(close.to).from)] : [];

/** Hides the drawn formula while its source is shown too. */
export const HIDE_RESULT_CSS = `.${LAST_LINE}:has(.cm-formatting-math) .math-block { display: none !important; }`;

function isInCallout(state: EditorState, pos: number): boolean {
	for (let { number } = state.doc.lineAt(pos); number > 0; number--) {
		const { text } = state.doc.line(number);
		if (quoteDepth(text) === 0) return false;
		if (isCalloutTitle(text)) return true;
	}
	return false;
}

export const quoteMarkTheme = EditorView.baseTheme({
	// Not in source mode. The marks keep their width, because the text of a quote hangs behind them.
	[`.is-live-preview & .${MARK}`]: { visibility: 'hidden' },
});
