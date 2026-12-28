/**
 * Draws an inline formula while the cursor stands right before or right behind it
 * (docs/features.md 8.5).
 *
 * Live Preview shows the source of an inline formula as long as the cursor touches it, also from
 * the outside. So a formula that was just left with Tab stays source until something else is
 * typed. Here the formula is drawn in exactly that state. Further away Live Preview draws it
 * itself, and with the cursor between the dollar signs the source shows as before.
 */
import { type EditorState, type Extension, RangeSetBuilder, StateField } from '@codemirror/state';
import { Decoration, type DecorationSet, EditorView, WidgetType } from '@codemirror/view';
import { type Formula, formulasIn } from './context';

export interface InlineResultOptions {
	/** Whether the editor draws formulas at all, as Live Preview does and source mode does not. */
	isDrawing(state: EditorState): boolean;
	/** Draws an inline formula. May throw while MathJax is not ready. */
	draw(tex: string): HTMLElement;
}

export function inlineResult({ isDrawing, draw }: InlineResultOptions): Extension {
	const decorate = (state: EditorState): DecorationSet => {
		const builder = new RangeSetBuilder<Decoration>();
		if (isDrawing(state)) {
			for (const { open, close, from, to } of formulasAtCursor(state)) {
				const widget = new ResultWidget(state.sliceDoc(from, to), draw);
				builder.add(open.from, close.to, Decoration.replace({ widget }));
			}
		}
		return builder.finish();
	};
	return StateField.define<DecorationSet>({
		create: decorate,
		// Also without a change of the text: the cursor moves, and the editor reads on in a long note.
		update: (_, transaction) => decorate(transaction.state),
		provide: (field) => EditorView.decorations.from(field),
	});
}

type Closed = Formula & { close: NonNullable<Formula['close']> };

/** The inline formulas that a lone cursor touches from the outside. */
export function formulasAtCursor(state: EditorState): Closed[] {
	const { main, ranges } = state.selection;
	const { head } = main;
	if (ranges.length > 1 || !main.empty || !state.sliceDoc(head - 1, head + 1).includes('$')) return [];
	const line = state.doc.lineAt(head);
	return formulasIn(state, line.from, line.to).filter(
		(formula): formula is Closed =>
			formula.kind === 'inline' &&
			formula.close !== null &&
			state.sliceDoc(formula.from, formula.to).trim() !== '' &&
			(formula.open.from === head || formula.close.to === head),
	);
}

class ResultWidget extends WidgetType {
	constructor(
		private readonly tex: string,
		private readonly draw: (tex: string) => HTMLElement,
	) {
		super();
	}

	eq(other: ResultWidget): boolean {
		return other.tex === this.tex;
	}

	toDOM(view: EditorView): HTMLElement {
		// The classes of what Live Preview puts in the place of an inline formula.
		const result = document.createElement('span');
		result.className = 'math math-inline is-loaded';
		try {
			result.append(this.draw(this.tex));
		} catch {
			result.textContent = `$${this.tex}$`;
		}
		// A click on the formula opens it, as on one that Live Preview drew: the cursor goes inside.
		result.addEventListener('mousedown', (event) => {
			const from = view.posAtDOM(result);
			const { left, width } = result.getBoundingClientRect();
			const isRight = event.clientX > left + width / 2;
			// Behind the first dollar sign, or before the last one.
			const anchor = from + 1 + (isRight ? this.tex.length : 0);
			view.dispatch({ selection: { anchor }, userEvent: 'select.pointer' });
			view.focus();
			event.preventDefault();
		});
		return result;
	}

	ignoreEvent(): boolean {
		return true;
	}
}
