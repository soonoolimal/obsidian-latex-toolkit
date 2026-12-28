/**
 * Numbers the `\tag`s of a block formula and puts each one where it belongs: on a line of its
 * own at the end of what it numbers, with the `\\` of that row behind it.
 */

/**
 * Environments that take `\tag` inside. A new one goes before their `\end`; in any other formula it
 * goes to the end. MathJax refuses `\tag` in `flalign*`, `xalignat*` and `xxalignat`.
 */
const TAGGED_ENVIRONMENTS = new Set([
	...['align', 'alignat', 'gather', 'eqnarray', 'multline', 'equation'].flatMap((name) => [name, `${name}*`]),
	'flalign',
	'xalignat',
]);

/** These have one number for all their rows. A second `\tag` is an error in MathJax. */
const ONE_NUMBER = /^(?:multline|equation)\*?$/;

interface Token {
	kind: 'tag' | 'notag' | 'row' | 'begin' | 'end' | 'other';
	from: number;
	to: number;
	/** Number of environments around it. */
	level: number;
	/** Whether braces are open around it in its environment. */
	inBraces: boolean;
	/** The environment that `\begin` or `\end` names. */
	name: string;
}

/** A `\tag` to write. `at` is where it stands now; a new one stands nowhere. */
interface Tag {
	at: Token | null;
	hasStar: boolean;
	/** What it numbers the formula with now. */
	label: string;
}

/** Something that takes one number: a row, or the formula as a whole. */
interface Unit {
	from: number;
	/** Where its text ends, before the `\\` that ends the row. */
	to: number;
	mark: Token | null;
	tags: Tag[];
}

export interface NumberedTags {
	/** The formula with its tags numbered and in place. */
	tex: string;
	/** The old and the new label of each tag that had one. */
	renamed: [before: string, after: string][];
}

/** The label of every `\\tag` of a formula, in its order. */
export function tagLabels(tex: string): string[] {
	return readTokens(tex).flatMap((at) => (at.kind === 'tag' ? [readTag(tex, at).label] : []));
}

/** A number of a formula and the row that it names. */
export interface PlacedTag {
	label: string;
	/** The row, from 0. `null` where the number names the formula as a whole. */
	row: number | null;
}

export interface PlacedTags {
	/** The formula without its tags. */
	tex: string;
	/** Number of rows that can take a number each. 0 where the formula has one number. */
	rows: number;
	tags: PlacedTag[];
}

/** Takes the tags out of a formula and tells which row each one names. */
export function placeTags(tex: string): PlacedTags {
	const tokens = readTokens(tex);
	const solid = tokens.filter((token) => token.kind !== 'tag' && token.kind !== 'notag');
	const { units, isRows } = unitsOf(tex, solid);
	const found = tokens.flatMap((at) => (at.kind === 'tag' ? [readTag(tex, at)] : []));
	const rows = isRows && !ONE_NUMBER.test(solid[0]?.name ?? '') ? units.slice(0, -1) : [];
	// MathJax does not draw the empty row behind the last `\\`. A tag in it numbers the row before.
	const last = rows[rows.length - 1];
	if (last && rows.length > 1 && !solid.some((token) => token.from >= last.from && token.to <= last.to)) rows.pop();
	const rowOf = (at: Token | null): number | null => {
		const index = at ? units.filter((unit) => unit.from <= at.from).length - 1 : -1;
		// The last unit is what stands behind the environment.
		return rows.length === 0 || index < 0 || index === units.length - 1 ? null : Math.min(index, rows.length - 1);
	};
	return {
		tex: without(tex, found, 0, tex.length),
		rows: rows.length,
		tags: found.map(({ at, label }) => ({ label, row: rowOf(at) })),
	};
}

/**
 * @param tex What stands between the `$$`, without the marks of a callout.
 * @param next Gives the next number.
 * @returns `null` for a formula that takes no number: an empty one, and one that ends with `\notag`
 * and has no tag elsewhere.
 */
export function numberTags(tex: string, next: () => string): NumberedTags | null {
	const tokens = readTokens(tex);
	/** What the formula consists of, without the marks for its numbers. */
	const solid = tokens.filter((token) => token.kind !== 'tag' && token.kind !== 'notag');
	const { units, isRows } = unitsOf(tex, solid);
	// `\notag` says that a row takes no number. A tag next to it stays as it is.
	const isOff = (unit: Unit | undefined): boolean => {
		const to = unit === units[units.length - 1] ? tex.length : (unit?.to ?? 0);
		return tokens.some((token) => token.kind === 'notag' && unit && token.from >= unit.from && token.to <= to);
	};
	const ownerOf = (at: Token): Unit | undefined =>
		[...units].reverse().find((unit) => unit.from <= at.from) ?? units[units.length - 1];
	const found = tokens.flatMap((at) => (at.kind === 'tag' && !isOff(ownerOf(at)) ? [readTag(tex, at)] : []));
	for (const tag of found) if (tag.at) ownerOf(tag.at)?.tags.push(tag);

	// MathJax does not draw a tag in the empty row behind the last `\\`. It numbers the row before.
	const rows = isRows ? units.slice(0, -1) : units;
	const last = rows[rows.length - 1];
	const beforeLast = rows[rows.length - 2];
	const isLastEmpty = last !== undefined && !solid.some((token) => token.from >= last.from && token.to <= last.to);
	if (last && beforeLast && isLastEmpty && beforeLast.tags.length === 0 && !isOff(beforeLast)) {
		beforeLast.tags = last.tags;
		last.tags = [];
	}
	// A formula without a number at its end gets one, also when rows above have theirs.
	const end = isLastEmpty && beforeLast ? beforeLast : last;
	const whole = isRows ? units[units.length - 1] : undefined;
	const hasEnd = [end, last, whole].some((unit) => unit && (unit.tags.length > 0 || isOff(unit)));
	if (tokens.length > 0 && !hasEnd) end?.tags.push({ at: null, hasStar: false, label: '' });
	if (units.every((unit) => unit.tags.length === 0)) return null;

	const renamed: NumberedTags['renamed'] = [];
	const writer = new Writer();
	let start = 0;
	for (const unit of units) {
		writer.add(without(tex, found, start, unit.from));
		const end = unit.mark?.to ?? unit.to;
		if (unit.tags.length === 0) {
			writer.add(without(tex, found, unit.from, end));
		} else {
			const lines = unit.tags.map(({ hasStar, label }) => {
				const number = next();
				if (label !== '') renamed.push([label, number]);
				return `\\tag${hasStar ? '*' : ''}{${number}}`;
			});
			const mark = unit.mark ? ` ${tex.slice(unit.mark.from, unit.mark.to).replace(/[ \t]+/g, '')}` : '';
			writer.add(without(tex, found, unit.from, unit.to).trimEnd());
			writer.addLines(lines.join('\n') + mark);
			// Empty lines below stay. Those above a `\\` would end up below it.
			if (!unit.mark) writer.add(tex.slice(lastEnd(tokens, unit), unit.to).replace(/^[ \t]+/, ''));
		}
		start = end;
	}
	writer.add(without(tex, found, start, tex.length));
	return { tex: writer.text, renamed };
}

/** Where the last thing in a unit ends. */
function lastEnd(tokens: Token[], { from, to }: Unit): number {
	return [...tokens].reverse().find((token) => token.from >= from && token.to <= to)?.to ?? from;
}

/** Joins the pieces of a formula. What follows a line of tags starts a new line. */
class Writer {
	text = '';
	private endsWithTags = false;

	add(piece: string): void {
		const rest = this.endsWithTags ? piece.replace(/^[ \t]+/, '') : piece;
		if (rest === '') return;
		this.text += this.endsWithTags && !rest.startsWith('\n') ? `\n${rest}` : rest;
		this.endsWithTags = false;
	}

	addLines(lines: string): void {
		this.text += this.text === '' || this.text.endsWith('\n') ? lines : `\n${lines}`;
		this.endsWithTags = true;
	}
}

function unitsOf(tex: string, solid: Token[]): { units: Unit[]; isRows: boolean } {
	const first = solid[0];
	const last = solid[solid.length - 1];
	const closing = solid.findIndex((token) => token.kind === 'end' && token.level === 0);
	const isRows =
		first?.kind === 'begin' && last?.kind === 'end' && TAGGED_ENVIRONMENTS.has(first.name) && closing === solid.length - 1;
	if (!isRows || !first || !last) {
		const mark = last?.kind === 'row' && last.level === 0 && !last.inBraces ? last : null;
		return { units: [{ from: 0, to: mark?.from ?? tex.length, mark, tags: [] }], isRows: false };
	}

	const units: Unit[] = [];
	let from = first.to;
	const breaks = solid.filter((token) => token.kind === 'row' && token.level === 1 && !token.inBraces);
	// Where all rows share one number, only a row break at the very end sets a row apart: the empty one.
	const marks = ONE_NUMBER.test(first.name) ? breaks.filter((mark) => mark === solid[solid.length - 2]) : breaks;
	for (const mark of marks) {
		units.push({ from, to: mark.from, mark, tags: [] });
		from = mark.to;
	}
	units.push({ from, to: last.from, mark: null, tags: [] });
	// What stands behind the environment numbers the formula as a whole.
	units.push({ from: last.to, to: tex.length, mark: null, tags: [] });
	return { units, isRows: true };
}

/** A part of the formula without the tags that stand in it. */
function without(tex: string, tags: Tag[], from: number, to: number): string {
	let text = tex.slice(from, to);
	const startsLine = from === 0 || tex.charAt(from - 1) === '\n';
	for (const { at } of [...tags].reverse()) {
		if (at && at.from >= from && at.to <= to) text = cutOut(text, at.from - from, at.to - from, startsLine);
	}
	return text;
}

/**
 * Takes `from..to` out of a text. A line that held nothing else goes with it.
 *
 * @param startsLine Whether the text starts where a line starts.
 */
function cutOut(text: string, from: number, to: number, startsLine: boolean): string {
	const lineFrom = text.lastIndexOf('\n', from - 1) + 1;
	const lineEnd = text.indexOf('\n', to);
	const lineTo = lineEnd < 0 ? text.length : lineEnd;
	const before = text.slice(lineFrom, from);
	const after = text.slice(to, lineTo).trimStart();
	const hasLeft = before.trim() !== '' || (lineFrom === 0 && !startsLine);
	if (!hasLeft && after === '') {
		return lineFrom > 0 ? text.slice(0, lineFrom - 1) + text.slice(lineTo) : text.slice(lineTo + 1);
	}
	const left = before.trim() === '' && lineFrom > 0 ? before : before.trimEnd();
	const gap = hasLeft && after !== '' ? ' ' : '';
	return text.slice(0, lineFrom) + left + gap + after + text.slice(lineTo);
}

/** The gap that may follow `\\`, as in `\\[0.5em]`. */
const ROW_MARK = /^\\\\\*?(?:[ \t]*\[[ \t]*[-+]?[\d.,]+[ \t]*[a-z]{2}[ \t]*\])?/;

function readTokens(tex: string): Token[] {
	const tokens: Token[] = [];
	/** Number of open braces in each environment around the position. The first is the formula. */
	const braces = [0];
	let pos = 0;
	const add = (kind: Token['kind'], length: number, name = ''): void => {
		const inBraces = (braces[braces.length - 1] ?? 0) > 0;
		tokens.push({ kind, from: pos, to: pos + length, level: braces.length - 1, inBraces, name });
		pos += length;
	};

	while (pos < tex.length) {
		const rest = tex.slice(pos);
		const space = /^\s+/.exec(rest);
		const top = braces.length - 1;
		if (space) {
			pos += space[0].length;
		} else if (rest.startsWith('%')) {
			const end = rest.indexOf('\n');
			add('other', end < 0 ? rest.length : end);
		} else if (rest.startsWith('{')) {
			add('other', 1);
			braces[top] = (braces[top] ?? 0) + 1;
		} else if (rest.startsWith('}')) {
			braces[top] = Math.max(0, (braces[top] ?? 0) - 1);
			add('other', 1);
		} else if (!rest.startsWith('\\')) {
			add('other', 1);
		} else {
			const [edge, kind, name] = /^\\(begin|end)\s*\{([^{}]*)\}/.exec(rest) ?? [];
			const verbatim = /^\\verb\*?([^A-Za-z\s])/.exec(rest);
			const command = /^\\(?:[A-Za-z]+|[^])?/.exec(rest)?.[0] ?? '\\';
			if (edge !== undefined && kind === 'begin') {
				add('begin', edge.length, name);
				braces.push(0);
			} else if (edge !== undefined) {
				if (braces.length > 1) braces.pop();
				add('end', edge.length, name);
			} else if (verbatim) {
				const end = rest.indexOf(verbatim[1] ?? '', verbatim[0].length);
				add('other', end < 0 ? verbatim[0].length : end + 1);
			} else if (command === '\\\\') {
				add('row', ROW_MARK.exec(rest)?.[0].length ?? 2);
			} else if (command === '\\tag') {
				add('tag', tagLength(rest));
			} else {
				add(command === '\\notag' ? 'notag' : 'other', command.length);
			}
		}
	}
	return tokens;
}

/** The length of a `\tag` with its label: `\tag{1}`, `\tag*{1}`, or `\tag 1` without braces. */
function tagLength(rest: string): number {
	const start = /^\\tag\*?\s*/.exec(rest)?.[0].length ?? 0;
	if (!rest.startsWith('{', start)) {
		const label = /^(?:\\(?:[A-Za-z]+|[^])|[^\\])/.exec(rest.slice(start))?.[0] ?? '';
		return label === '' ? rest.trimEnd().length : start + label.length;
	}
	let depth = 0;
	for (let index = start; index < rest.length; index++) {
		const char = rest.charAt(index);
		if (char === '\\') index++;
		if (char === '{') depth++;
		if (char === '}' && --depth === 0) return index + 1;
	}
	return rest.length;
}

function readTag(tex: string, at: Token): Tag {
	const [, star = '', label = ''] = /^\\tag(\*?)\s*([^]*)$/.exec(tex.slice(at.from, at.to)) ?? [];
	return { at, hasStar: star !== '', label: label.replace(/^\{([^]*)\}$/, '$1').trim() };
}
