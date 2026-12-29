/** Finds the brackets of a formula that belong together. */
import { holdsWords } from './scan';
import { CLOSING, CLOSING_OF, isGap, rowBreakAtStart, takesBracket, tokenize } from './tokens';

export interface Range {
	from: number;
	to: number;
}

/** `left` for `\left...\right`, `fixed` for `\big` and the like, `null` for a bracket alone. */
export type BracketSize = 'left' | 'fixed' | null;

export interface BracketPair {
	/** With the `\left` or `\big` in front. */
	open: Range;
	close: Range;
	size: BracketSize;
	/** The bars of this pair, and not of something inside it. */
	bars: Bar[];
	/** Whether a `&` or `\\` stands between them. LaTeX allows no `\left...\right` there. */
	isSplit: boolean;
	/** `{}`, or `[]` that holds an option, as in `\sqrt[3]{x}`. They do not show in the result. */
	isArgument: boolean;
}

export interface Brackets {
	/** In the order in which they close, so inner pairs come first. */
	pairs: BracketPair[];
	/** Those without a partner. */
	alone: Range[];
}

/** `\mid`, or `\middle|` with the gaps around it. */
export interface Bar extends Range {
	/** What follows `\middle`. `null` for `\mid`. */
	sign: string | null;
}

/** After these, `[` starts an optional argument. */
const TAKES_OPTION = /^\\(?:sqrt|cfrac|smash|x(?:left|right|leftright|Left|Right|Leftright)arrow)$/;

interface Opening extends Pick<BracketPair, 'open' | 'size' | 'bars' | 'isArgument'> {
	/** What closes it. `null` after `\left`, which any `\right` closes. */
	closing: string | null;
	cell: number;
}

/** `{}` or an environment, or the formula itself. No pair goes across its edges. */
interface Frame {
	/** The `{`, or `null` for the others. */
	brace: Range | null;
	/** Whether it holds words, where a bracket is only a character. */
	hasWords: boolean;
	open: Opening[];
	/** Goes up at each `&` and `\\`. */
	cell: number;
}

interface Token extends Range {
	text: string;
	/** What stands behind `\left`, `\middle` or `\big`. */
	sign: string | null;
}

/** The pairs that show in the result. Inner ones come first. */
export function bracketPairs(source: string): BracketPair[] {
	return matchBrackets(source).pairs.filter(({ isArgument }) => !isArgument);
}

export function matchBrackets(source: string): Brackets {
	const pairs: BracketPair[] = [];
	const alone: Range[] = [];
	let frame: Frame = { brace: null, hasWords: false, open: [], cell: 0 };
	const frames: Frame[] = [frame];
	const enter = (brace: Range | null, hasWords: boolean): void => {
		frame = { brace, hasWords, open: [], cell: 0 };
		frames.push(frame);
	};
	/** Leaves the last frame of a kind. What is still open in it has no partner. */
	const leave = (isBrace: boolean): Range | null => {
		let index = frames.length - 1;
		while (index > 0 && (frames[index]?.brace !== null) !== isBrace) index--;
		if (index === 0) return null;
		const left = frames.splice(index);
		alone.push(...left.flatMap(({ open }) => open.map((opening) => opening.open)));
		alone.push(...left.slice(1).flatMap(({ brace }) => brace ?? []));
		frame = frames[index - 1] ?? frame;
		return left[0]?.brace ?? null;
	};

	const tokens = readTokens(source);
	for (const [index, token] of tokens.entries()) {
		const { text, from, to } = token;
		const before = tokens[index - 1];
		if (text === '{') enter({ from, to }, frame.hasWords || holdsWords(before?.text ?? ''));
		else if (text === '\\begin') enter(null, false);
		else if (text === '\\end') leave(false);
		else if (text === '}') {
			const brace = leave(true);
			if (brace) pairs.push(argument(brace, { from, to }));
			else alone.push({ from, to });
		} else if (frame.hasWords) continue;
		else if (text === '&' || text === '\\\\') frame.cell++;
		else if (text === '\\mid') {
			if (!/^[_^]$/.test(before?.text ?? '')) addBar(frame, () => true, { ...token, sign: null });
		} else if (text === '\\middle') {
			addBar(frame, ({ size }) => size === 'left', withGaps(token, before, tokens[index + 1]));
		} else {
			const opening = openingOf(token);
			if (opening) {
				const isArgument = text === '[' && (TAKES_OPTION.test(before?.text ?? '') || isRowGap(source, tokens, index));
				frame.open.push({ ...opening, open: { from, to }, bars: [], isArgument, cell: frame.cell });
			} else if (isClosing(token)) {
				const pair = close(frame, token, alone);
				if (pair) pairs.push(pair);
				else alone.push({ from, to });
			}
		}
	}
	alone.push(...frames.flatMap(({ brace, open }) => [...(brace ? [brace] : []), ...open.map((opening) => opening.open)]));
	return { pairs, alone };
}

function argument(open: Range, close: Range): BracketPair {
	return { open, close, size: null, bars: [], isSplit: false, isArgument: true };
}

/** Without spaces. A bracket and the command in front of it are one token. */
function readTokens(source: string): Token[] {
	const found: Token[] = [];
	const texts = tokenize(source);
	let from = 0;
	for (let index = 0; index < texts.length; index++) {
		const text = texts[index] ?? '';
		const sign = takesBracket(text) ? (texts[++index] ?? '') : null;
		const to = from + text.length + (sign?.length ?? 0);
		if (text.trim() !== '') found.push({ text, sign, from, to });
		from = to;
	}
	return found;
}

/** Whether the `[` holds the gap of the `\\` right before it, as in `\\[0.5em]`. */
function isRowGap(source: string, tokens: Token[], index: number): boolean {
	const row = tokens[tokens[index - 1]?.text === '*' ? index - 2 : index - 1];
	if (row?.text !== '\\\\') return false;
	const end = row.from + rowBreakAtStart(source.slice(row.from));
	return end > (tokens[index]?.from ?? end);
}

function openingOf({ text, sign }: Token): Pick<Opening, 'size' | 'closing'> | null {
	if (text === '\\left') return { size: 'left', closing: null };
	const closing = text === '\\right' ? undefined : CLOSING_OF.get(sign ?? text);
	return closing === undefined ? null : { size: sign === null ? null : 'fixed', closing };
}

function isClosing({ text, sign }: Token): boolean {
	return text === '\\right' || (text !== '\\left' && CLOSING.has(sign ?? text));
}

function close({ open, cell }: Frame, { text, sign, from, to }: Token, alone: Range[]): BracketPair | null {
	const size: BracketSize = text === '\\right' ? 'left' : sign === null ? null : 'fixed';
	const bracket = sign ?? text;
	for (let index = open.length - 1; index >= 0; index--) {
		const opening = open[index];
		if (opening?.size !== size || (size !== 'left' && opening.closing !== bracket)) continue;
		// What was opened behind it has no partner.
		alone.push(...open.splice(index).slice(1).map((inner) => inner.open));
		const { bars, isArgument } = opening;
		return { open: opening.open, close: { from, to }, size, bars, isSplit: opening.cell !== cell, isArgument };
	}
	return null;
}

function addBar({ open }: Frame, isOwner: (opening: Opening) => boolean, { from, to, sign }: Bar): void {
	open.filter(isOwner).pop()?.bars.push({ from, to, sign });
}

function withGaps(token: Token, before: Token | undefined, after: Token | undefined): Token {
	const hasGaps = before?.to === token.from && after?.from === token.to && isGap(before.text) && isGap(after.text);
	return hasGaps ? { ...token, from: before.from, to: after.to } : token;
}
