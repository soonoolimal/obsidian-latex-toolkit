/**
 * Stands in for Obsidian's Markdown mode, which is not available outside Obsidian.
 * It gives formulas the same node names, as recorded from Latex Suite's source.
 */
import { StreamLanguage } from '@codemirror/language';
import { tags } from '@lezer/highlight';

interface MarkdownState {
	formula: '$' | '$$' | null;
	code: boolean;
}

const words = 'formatting formatting-math formatting-math-begin formatting-math-end math math-block formatting-quote quote strong inline-code';

export const fakeMarkdown = StreamLanguage.define<MarkdownState>({
	startState: () => ({ formula: null, code: false }),
	copyState: (state) => ({ ...state }),
	tokenTable: Object.fromEntries(words.split(' ').map((word) => [word, tags.content])),
	token(stream, state) {
		if (stream.sol() && stream.match(/^(?:> ?)+/)) return 'formatting formatting-quote quote';
		if (stream.match('`')) {
			state.code = !state.code;
			return 'inline-code';
		}
		if (state.code) {
			stream.next();
			return 'inline-code';
		}
		if (state.formula === null) {
			if (stream.match('$$')) state.formula = '$$';
			else if (stream.match(/^\$(?=[^\s$][^$]*\$)/)) state.formula = '$';
			else {
				stream.next();
				stream.eatWhile(/[^$`]/);
				return null;
			}
			const block = state.formula === '$$' ? ' math-block' : '';
			return `formatting formatting-math formatting-math-begin keyword math${block}`;
		}
		if (stream.match(state.formula)) {
			state.formula = null;
			return 'formatting formatting-math formatting-math-end keyword math math-';
		}
		if (stream.match(/^\\(?:[A-Za-z]+|.)/)) return 'math tag';
		stream.next();
		stream.eatWhile(/[^$\\]/);
		return 'math';
	},
});
