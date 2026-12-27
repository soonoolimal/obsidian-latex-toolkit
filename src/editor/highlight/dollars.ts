// The colours are taken from artisticat1/obsidian-latex-suite@1.14.7
// (src/editor_extensions/highlight_dollar.ts), MIT, Copyright (c) 2022 artisticat1.
/** Colours the dollar signs around a formula. They are red when the formula does not end. */
import { Decoration, EditorView } from '@codemirror/view';
import type { Range } from '../../core/tex/pairs';
import type { FindMarks } from './marks';

const DOLLAR = 'latex-toolkit-dollar';
const LONE_DOLLAR = 'latex-toolkit-lone-dollar';

export const markDollars: FindMarks = ({ selection }, { open, close }) => {
	const mark = (name: string, { from, to }: Range) => Decoration.mark({ class: name }).range(from, to);
	if (close) return [mark(DOLLAR, open), mark(DOLLAR, close)];
	// `$‸$` reads as the start of a block that does not end.
	const isBeingTyped = selection.ranges.some(({ head }) => open.from < head && head < open.to);
	return [mark(isBeingTyped ? DOLLAR : LONE_DOLLAR, open)];
};

export const dollarTheme = EditorView.baseTheme({
	[`.${DOLLAR}`]: { color: '#61ae08' },
	[`.${LONE_DOLLAR}`]: { color: '#f00' },
});
