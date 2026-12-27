// The colours are taken from artisticat1/obsidian-latex-suite@1.14.7
// (src/editor_extensions/highlight_brackets.ts), MIT, Copyright (c) 2022 artisticat1.
/** Colours brackets by pair, and marks the pair around the cursor. */
import { Decoration, EditorView } from '@codemirror/view';
import { colorBrackets, pairAt } from '../../core/display/bracket-colors';
import type { FindMarks } from './marks';

const CLASS = 'latex-toolkit-bracket';
const ALONE = 'latex-toolkit-lone-bracket';
const AROUND_CURSOR = 'latex-toolkit-current-bracket';

export const markBrackets: FindMarks = (state, { from: start, to: end }) =>
	colorBrackets(state.sliceDoc(start, end)).map(({ from, to, color }) =>
		Decoration.mark({ class: color === null ? ALONE : `${CLASS}-${color}` }).range(start + from, start + to),
	);

export const markPairAtCursor: FindMarks = (state, { from: start, to: end }) =>
	state.selection.ranges.flatMap(({ from, to }) => {
		if (from < start || to > end) return [];
		const pair = pairAt(state.sliceDoc(start, end), { from: from - start, to: to - start });
		const mark = Decoration.mark({ class: AROUND_CURSOR });
		return pair ? [pair.open, pair.close].map((range) => mark.range(start + range.from, start + range.to)) : [];
	});

export const bracketTheme = EditorView.baseTheme({
	[`.theme-light & .${CLASS}-0`]: { color: '#527aff' },
	[`.theme-light & .${CLASS}-1`]: { color: '#ff50b7' },
	[`.theme-light & .${CLASS}-2`]: { color: '#69ba00' },
	[`.theme-dark & .${CLASS}-0`]: { color: '#47b8ff' },
	[`.theme-dark & .${CLASS}-1`]: { color: '#ff55cd' },
	[`.theme-dark & .${CLASS}-2`]: { color: '#73ff63' },
	[`.${ALONE}`]: { color: 'rgb(255 18 18 / 80%)' },
	[`.theme-light & .${AROUND_CURSOR}`]: { backgroundColor: 'hsl(var(--accent-h) var(--accent-s) 40% / 30%)' },
	[`.theme-dark & .${AROUND_CURSOR}`]: { backgroundColor: 'hsl(var(--accent-h) var(--accent-s) 70% / 60%)' },
});
