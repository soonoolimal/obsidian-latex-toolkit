// Ported from artisticat1/obsidian-latex-suite@1.14.7 (src/editor_extensions/highlight_brackets.ts),
// MIT, Copyright (c) 2022 artisticat1. Modified: works on the pairs of core/tex/pairs.ts.
/** Tells which brackets of a formula belong together, for the colours in the editor. */
import { type BracketPair, matchBrackets, type Range } from '../tex/pairs';

/** After this many levels the colours start again. */
export const COLOR_COUNT = 3;

export interface ColoredBracket extends Range {
	/** `null` when it has no partner. */
	color: number | null;
}

export function colorBrackets(source: string): ColoredBracket[] {
	const { pairs, alone } = matchBrackets(source);
	const colored: ColoredBracket[] = alone.map(({ from, to }) => ({ from, to, color: null }));
	/** Where the pairs around the current one end. */
	const around: number[] = [];
	for (const { open, close } of outerFirst(pairs)) {
		while ((around[around.length - 1] ?? Infinity) <= open.from) around.pop();
		const color = around.length % COLOR_COUNT;
		colored.push({ ...open, color }, { ...close, color });
		around.push(close.to);
	}
	return colored;
}

/** The innermost pair around the cursor, or the first one that ends in the selection. */
export function pairAt(source: string, { from, to }: Range): BracketPair | null {
	const pairs = outerFirst(matchBrackets(source).pairs);
	if (from < to) return pairs.find(({ close }) => from <= close.to && close.to <= to) ?? null;
	return pairs.filter(({ open, close }) => open.from <= from && from <= close.to).pop() ?? null;
}

function outerFirst(pairs: BracketPair[]): BracketPair[] {
	return pairs.sort((a, b) => a.open.from - b.open.from);
}
