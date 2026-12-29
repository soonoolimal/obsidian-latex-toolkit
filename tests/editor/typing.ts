/** Types into an editor state the way `input.ts` does, without a browser. */
import { history, undo } from '@codemirror/commands';
import { EditorSelection, EditorState, type TransactionSpec } from '@codemirror/state';
import { vi } from 'vitest';
import type { FixedSize } from '../../src/core/engine/brackets';
import type { NameTables } from '../../src/core/snippets/table';
import { onBackspace, onCharacter, onEnter, onShiftEnter, onShiftTab, onTab, onUndo, type Response } from '../../src/editor/keys';
import { bracketMeasure } from '../../src/editor/brackets/resize';
import { session } from '../../src/editor/session';
import type { ItemOptions } from '../../src/editor/text';
import { tables } from '../snippets';
import { fakeMarkdown } from './fake-markdown';

/** Keys that are not characters, inside the text to type. */
const BACKSPACE = '⌫';
const UNDO = '↶';
const LEFT = '←';
const RIGHT = '→';
const TAB = '⇥';
const SHIFT_TAB = '⇤';
const SHIFT_ENTER = '⏎';
const ENTER = '↵';

/** Stands in for MathJax, which tells the size of brackets. */
const measureRoughly = (formula: string): FixedSize => {
	if (formula.includes('\\sum_')) return '\\Bigg';
	if (formula.includes('\\int')) return '\\bigg';
	return formula.includes('\\frac') ? '\\Big' : '';
};

export interface TypingOptions {
	tables?: NameTables;
	casesComma?: boolean;
	items?: ItemOptions;
}

export class Typist {
	private state: EditorState;

	/** `‸` marks the cursor. Two of them mark a selection. `pause` is the time between two keys in ms. */
	constructor(text: string, private readonly pause = 100, private readonly options: TypingOptions = {}) {
		const [before = '', second = '', third] = text.split('‸');
		const anchor = before.length;
		this.state = EditorState.create({
			doc: before + second + (third ?? ''),
			selection: { anchor, head: third === undefined ? anchor : anchor + second.length },
			extensions: [
				fakeMarkdown,
				history(),
				session,
				bracketMeasure.of(measureRoughly),
				EditorState.allowMultipleSelections.of(true),
			],
		});
	}

	private get tables(): NameTables {
		return this.options.tables ?? tables;
	}

	type(keys: string): this {
		for (const key of keys) {
			vi.setSystemTime(Date.now() + this.pause);
			this.press(key);
		}
		return this;
	}

	/** The note, with `‸` at each cursor and `«»` around what is selected. */
	get text(): string {
		let text = '';
		let end = 0;
		for (const { from, to, empty } of this.state.selection.ranges) {
			text += this.state.sliceDoc(end, from);
			text += empty ? '‸' : `«${this.state.sliceDoc(from, to)}»`;
			end = to;
		}
		return text + this.state.sliceDoc(end);
	}

	apply(change: TransactionSpec): void {
		this.state = this.state.update(change).state;
	}

	/** Selects the given text, as with the mouse. */
	select(text: string): this {
		const from = this.state.doc.toString().indexOf(text);
		this.apply({ selection: { anchor: from, head: from + text.length }, userEvent: 'select.pointer' });
		return this;
	}

	private press(key: string): void {
		const { from, to, head } = this.state.selection.main;
		if (key === TAB || key === SHIFT_TAB) {
			if (this.follow(key === TAB ? onTab(this.state, this.tables) : onShiftTab(this.state))) return;
			this.apply({ changes: { from, to, insert: '<tab>' }, selection: { anchor: from + 5 } });
		} else if (key === SHIFT_ENTER) {
			if (this.follow(onShiftEnter(this.state, this.options.casesComma ?? true))) return;
			this.apply({ ...this.state.replaceSelection('<enter>'), userEvent: 'input' });
		} else if (key === ENTER) {
			if (this.follow(onEnter(this.state, this.tables, this.options.items ?? { label: true, period: true }))) return;
			this.apply({ ...this.state.replaceSelection('\n'), userEvent: 'input' });
		} else if (key === BACKSPACE) {
			if (this.follow(onBackspace(this.state))) return;
			this.apply({
				...this.state.changeByRange((range) => {
					const start = range.empty ? Math.max(0, range.from - 1) : range.from;
					return { changes: { from: start, to: range.to }, range: EditorSelection.cursor(start) };
				}),
				userEvent: 'delete.backward',
			});
		} else if (key === UNDO) {
			if (this.follow(onUndo(this.state))) return;
			undo({ state: this.state, dispatch: (transaction) => (this.state = transaction.state) });
		} else if (key === LEFT || key === RIGHT) {
			this.apply({ selection: { anchor: head + (key === LEFT ? -1 : 1) }, userEvent: 'select' });
		} else {
			if (this.follow(onCharacter(this.state, from, to, key, this.tables))) return;
			this.apply({ ...this.state.replaceSelection(key), userEvent: 'input.type' });
		}
	}

	private follow(response: Response): boolean {
		const last = response?.[response.length - 1];
		if (last) this.state = last.state;
		return last !== undefined;
	}
}
