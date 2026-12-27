// The look of the marks is taken from artisticat1/obsidian-latex-suite@1.14.7
// (src/snippets/codemirror/tabstops_state_field.ts), MIT, Copyright (c) 2022 artisticat1.
/** Shows the holes that Tab has yet to visit. */
import { type Extension, RangeSet, type Range } from '@codemirror/state';
import { Decoration, type DecorationSet, EditorView, WidgetType } from '@codemirror/view';
import { sessionField } from '../session';
import type { Stops } from './stops';

const FILLED = 'latex-toolkit-hole';
const EMPTY = 'latex-toolkit-empty-hole';

class EmptyHole extends WidgetType {
	override eq(): boolean {
		return true;
	}

	toDOM(): HTMLElement {
		const mark = document.createElement('span');
		mark.className = EMPTY;
		return mark;
	}

	override ignoreEvent(): boolean {
		return false;
	}
}

const filledHole = Decoration.mark({ class: FILLED });
const emptyHole = Decoration.widget({ widget: new EmptyHole(), side: 1 });

function drawStops({ list, current }: Stops): DecorationSet {
	const marks: Range<Decoration>[] = [];
	const cursor = list[current]?.ranges ?? [];
	for (const { ranges, isExit } of list.slice(current + 1)) {
		if (isExit) continue;
		for (const { from, to } of ranges) {
			const holdsCursor = cursor.some((range) => from <= range.from && range.to <= to);
			if (!holdsCursor) marks.push(from === to ? emptyHole.range(from) : filledHole.range(from, to));
		}
	}
	return RangeSet.of(marks, true);
}

export const holeMarks: Extension = [
	EditorView.decorations.compute([sessionField], (state) => drawStops(state.field(sessionField).stops)),
	EditorView.baseTheme({
		[`.${FILLED}`]: { borderRadius: '2px', backgroundColor: '#87cefa2e' },
		[`.${EMPTY}`]: {
			display: 'inline-block',
			width: '0',
			height: '1.15em',
			margin: '0 -0.7px -0.7em',
			verticalAlign: 'text-top',
			borderLeft: '1.4px dotted #888',
		},
	}),
];
