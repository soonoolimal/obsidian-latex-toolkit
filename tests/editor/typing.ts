/** Types into an editor state the way `input.ts` does, without a browser. */
import { history, undo } from '@codemirror/commands';
import { EditorState, type TransactionSpec } from '@codemirror/state';
import { vi } from 'vitest';
import { eraseCharacter, revertConversion, runField, typeCharacter } from '../../src/editor/run';
import { tables } from '../snippets';
import { fakeMarkdown } from './fake-markdown';

/** Keys that are not characters, inside the text to type. */
const BACKSPACE = '⌫';
const UNDO = '↶';
const LEFT = '←';
const RIGHT = '→';

export class Typist {
	private state: EditorState;

	/** `‸` marks the cursor. Two of them mark a selection. `pause` is the time between two keys in ms. */
	constructor(text: string, private readonly pause = 100) {
		const [before = '', second = '', third] = text.split('‸');
		const anchor = before.length;
		this.state = EditorState.create({
			doc: before + second + (third ?? ''),
			selection: { anchor, head: third === undefined ? anchor : anchor + second.length },
			extensions: [fakeMarkdown, history(), runField],
		});
	}

	type(keys: string): this {
		for (const key of keys) {
			vi.setSystemTime(Date.now() + this.pause);
			this.press(key);
		}
		return this;
	}

	/** The note, with `‸` at the cursor. */
	get text(): string {
		const { head } = this.state.selection.main;
		return `${this.state.sliceDoc(0, head)}‸${this.state.sliceDoc(head)}`;
	}

	apply(change: TransactionSpec): void {
		this.state = this.state.update(change).state;
	}

	private press(key: string): void {
		const { from, to, head } = this.state.selection.main;
		if (key === BACKSPACE) {
			this.apply(
				eraseCharacter(this.state, tables) ?? {
					changes: { from: from === to ? from - 1 : from, to },
					userEvent: 'delete.backward',
				},
			);
		} else if (key === UNDO) {
			const change = revertConversion(this.state, tables);
			if (change) this.apply(change);
			else undo({ state: this.state, dispatch: (transaction) => (this.state = transaction.state) });
		} else if (key === LEFT || key === RIGHT) {
			this.apply({ selection: { anchor: head + (key === LEFT ? -1 : 1) }, userEvent: 'select' });
		} else {
			this.apply(
				typeCharacter(this.state, from, to, key, tables) ?? {
					changes: { from, to, insert: key },
					selection: { anchor: from + key.length },
					userEvent: 'input.type',
				},
			);
		}
	}
}
