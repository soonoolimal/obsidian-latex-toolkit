/** Reads the templates of snippets.js, such as `\frac{$0}{$1}`. */

export interface Hole {
	/** Holes are visited in the order of their numbers. Equal numbers are filled in together. */
	number: number;
	/** Text that stands in the hole until something is typed. */
	placeholder: string;
}

export type TemplatePart = string | Hole;

const HOLE = /\$\{(\d+):([^{}]*)\}|\$(\d)/g;

export function parseTemplate(source: string): TemplatePart[] {
	const parts: TemplatePart[] = [];
	let start = 0;
	for (const match of source.matchAll(HOLE)) {
		if (match.index > start) parts.push(source.slice(start, match.index));
		parts.push({ number: Number(match[1] ?? match[3]), placeholder: match[2] ?? '' });
		start = match.index + match[0].length;
	}
	if (start < source.length) parts.push(source.slice(start));
	return parts;
}

/** Ranges that are filled in together, relative to the text around them. */
export interface Stop {
	ranges: { from: number; to: number }[];
	/** Added after a template that does not end with a hole, so that Tab can leave it. */
	isExit: boolean;
}

export interface FilledTemplate {
	text: string;
	/** In the order that Tab visits them. The first one is hole 0. */
	stops: Stop[];
}

export function hasHole(parts: TemplatePart[]): boolean {
	return parts.some((part) => typeof part !== 'string');
}

/** Puts `start` in front of every line but the first. */
export function indentLines(parts: TemplatePart[], start: string): TemplatePart[] {
	return parts.map((part) => (typeof part === 'string' ? part.replaceAll('\n', `\n${start}`) : part));
}

/** The text of a template up to its hole 0. */
export function textBeforeContent(parts: TemplatePart[]): string {
	let text = '';
	for (const part of parts) {
		if (typeof part !== 'string' && part.number === 0) break;
		text += typeof part === 'string' ? part : part.placeholder;
	}
	return text;
}

/** Writes a template out. `content` goes into hole 0 in place of its placeholder. */
export function fillTemplate(parts: TemplatePart[], content: string | null = null): FilledTemplate {
	let text = '';
	const byNumber = new Map<number, Stop>();
	for (const part of parts) {
		if (typeof part === 'string') {
			text += part;
			continue;
		}
		const inside = part.number === 0 && content !== null ? content : part.placeholder;
		const stop = byNumber.get(part.number) ?? { ranges: [], isExit: false };
		stop.ranges.push({ from: text.length, to: text.length + inside.length });
		byNumber.set(part.number, stop);
		text += inside;
	}
	const stops = [...byNumber].sort(([a], [b]) => a - b).map(([, stop]) => stop);
	const end = { from: text.length, to: text.length };
	if (stops[stops.length - 1]?.ranges.some((range) => range.to === end.to) !== true) {
		stops.push({ ranges: [end], isExit: true });
	}
	return { text, stops };
}

export function shiftStops(stops: Stop[], by: number): Stop[] {
	return stops.map(({ ranges, isExit }) => ({
		ranges: ranges.map(({ from, to }) => ({ from: from + by, to: to + by })),
		isExit,
	}));
}
