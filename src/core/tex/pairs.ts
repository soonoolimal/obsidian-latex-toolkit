/** Finds the brackets of a formula that belong together. */
import { isGap, takesBracket, tokenize } from './tokens';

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
}

/** `\mid`, or `\middle|` with the gaps around it. */
export interface Bar extends Range {
	/** What follows `\middle`. `null` for `\mid`. */
	sign: string | null;
}

const CLOSING_OF: Partial<Record<string, string>> = {
	'(': ')',
	'[': ']',
	'\\{': '\\}',
	'\\langle': '\\rangle',
	'\\lvert': '\\rvert',
	'\\lVert': '\\rVert',
	'\\lfloor': '\\rfloor',
	'\\lceil': '\\rceil',
};
const CLOSING = new Set(Object.values(CLOSING_OF));

/** After these, `[` starts an optional argument. */
const TAKES_OPTION = /^\\(?:\\|sqrt|cfrac|smash|x(?:left|right|leftright|Left|Right|Leftright)arrow)$/;

interface Opening extends Pick<BracketPair, 'open' | 'size' | 'bars'> {
	/** What closes it. `null` after `\left`, which any `\right` closes. */
	closing: string | null;
	isOption: boolean;
	cell: number;
}

/** `{}` or an environment, or the formula itself. No pair goes across its edges. */
interface Frame {
	isGroup: boolean;
	open: Opening[];
	/** Goes up at each `&` and `\\`. */
	cell: number;
}

interface Token extends Range {
	text: string;
	/** What stands behind `\left`, `\middle` or `\big`. */
	sign: string | null;
}

/** In the order in which they close, so inner pairs come first. */
export function bracketPairs(source: string): BracketPair[] {
	const pairs: BracketPair[] = [];
	const frames: Frame[] = [];
	let frame: Frame = { isGroup: false, open: [], cell: 0 };
	const enter = (isGroup: boolean): void => {
		frames.push(frame);
		frame = { isGroup, open: [], cell: 0 };
	};
	const leave = (isGroup: boolean): void => {
		// What is still open in it has no partner.
		while (frames.length > 0) {
			const isFound = frame.isGroup === isGroup;
			frame = frames.pop() ?? frame;
			if (isFound) break;
		}
	};

	const tokens = readTokens(source);
	for (const [index, token] of tokens.entries()) {
		const { text } = token;
		if (text === '{' || text === '\\begin') enter(text === '{');
		else if (text === '}' || text === '\\end') leave(text === '}');
		else if (text === '&' || text === '\\\\') frame.cell++;
		else if (text === '\\mid') {
			if (!/^[_^]$/.test(tokens[index - 1]?.text ?? '')) addBar(frame, () => true, { ...token, sign: null });
		} else if (text === '\\middle') {
			addBar(frame, ({ size }) => size === 'left', withGaps(token, tokens[index - 1], tokens[index + 1]));
		} else {
			const opening = openingOf(token);
			if (opening) {
				const isOption = text === '[' && TAKES_OPTION.test(tokens[index - 1]?.text ?? '');
				frame.open.push({ ...opening, open: token, bars: [], isOption, cell: frame.cell });
			} else {
				const pair = close(frame, token);
				if (pair) pairs.push(pair);
			}
		}
	}
	return pairs;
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

function openingOf({ text, sign }: Token): Pick<Opening, 'size' | 'closing'> | null {
	if (text === '\\left') return { size: 'left', closing: null };
	const closing = text === '\\right' ? undefined : CLOSING_OF[sign ?? text];
	return closing === undefined ? null : { size: sign === null ? null : 'fixed', closing };
}

function close({ open, cell }: Frame, { text, sign, from, to }: Token): BracketPair | null {
	const size: BracketSize = text === '\\right' ? 'left' : sign === null ? null : 'fixed';
	const bracket = sign ?? text;
	if (size !== 'left' && !CLOSING.has(bracket)) return null;
	for (let index = open.length - 1; index >= 0; index--) {
		const opening = open[index];
		if (opening?.size !== size || (size !== 'left' && opening.closing !== bracket)) continue;
		// What was opened behind it has no partner.
		open.length = index;
		if (opening.isOption) return null;
		return { open: opening.open, close: { from, to }, size, bars: opening.bars, isSplit: opening.cell !== cell };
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
