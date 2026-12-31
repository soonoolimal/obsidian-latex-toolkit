/**
 * Reads a formula from its start to the cursor and tells what surrounds the cursor.
 */
import { maskUnread, rowBreakAtStart, unreadAt } from './tokens';

/**
 * - `math`: names turn into commands.
 * - `text`: words, as in `\text{...}`.
 * - `name`: something that must stay as typed, as in `\begin{...}` or the colour of `\textcolor`,
 *   and what MathJax does not read as formula: a comment, or the text of `\verb`.
 */
export type TexMode = 'math' | 'text' | 'name';

export interface TexContext {
	mode: TexMode;
	/** The command whose argument holds the cursor when `mode` is not `math`, such as `\text`. In a comment it is `%`. */
	argumentOf: string | null;
	/** Environments around the cursor, outermost first. */
	environments: string[];
	/** Number of open `{` around the cursor, inside the innermost environment. */
	braceDepth: number;
	/** Number of `&` before the cursor in the current row of the innermost environment. */
	cellsBefore: number;
	/** Where the current row starts: after `\begin{...}` or after the last `\\`. */
	rowStart: number;
	/** Where the `\begin` of the innermost environment stands. */
	environmentStart: number;
}

interface EnvironmentFrame {
	kind: 'environment';
	/** `null` for the formula itself. */
	name: string | null;
	start: number;
	cellsBefore: number;
	rowStart: number;
}

interface GroupFrame {
	kind: 'group';
	mode: TexMode;
	argumentOf: string | null;
}

type Frame = EnvironmentFrame | GroupFrame;

interface ExpectedArguments {
	command: string;
	modes: TexMode[];
}

/** What each argument holds, for the commands whose arguments are not plain math. */
const ARGUMENTS: Record<string, TexMode[]> = {
	...forEach(['text', 'textrm', 'textup', 'textit', 'textbf', 'textsf', 'texttt', 'textnormal', 'mbox', 'hbox', 'fbox'], ['text']),
	...forEach(['tag', 'label', 'ref', 'eqref', 'operatorname', 'color', 'unicode', 'require'], ['name']),
	textcolor: ['name', 'math'],
	colorbox: ['name', 'text'],
	fcolorbox: ['name', 'name', 'text'],
	class: ['name', 'math'],
	cssId: ['name', 'math'],
	style: ['name', 'math'],
	href: ['name', 'math'],
};

/** Environments that take an argument: the columns of `array`, the count of `alignat`. */
const ENVIRONMENTS_WITH_ARGUMENT = ['array', 'darray', 'subarray', 'alignat', 'alignat*', 'alignedat'];

export function scanTex(source: string, cursor: number): TexContext {
	const text = maskUnread(source).slice(0, cursor);
	const frames: Frame[] = [{ kind: 'environment', name: null, start: 0, cellsBefore: 0, rowStart: 0 }];
	/** Arguments still expected by the last command. */
	let expected: ExpectedArguments | null = null;
	/** Arguments to expect again once a group closes, such as the second one of `\textcolor`. */
	const waiting = new Map<GroupFrame, ExpectedArguments>();

	let pos = 0;
	while (pos < text.length) {
		const rest = text.slice(pos);
		const space = /^\s+/.exec(rest);
		if (space) {
			pos += space[0].length;
			continue;
		}

		const char = rest.charAt(0);
		if (char === '{') {
			const frame = openGroup(frames[frames.length - 1], expected);
			if (expected && expected.modes.length > 1) {
				waiting.set(frame, { command: expected.command, modes: expected.modes.slice(1) });
			}
			frames.push(frame);
			expected = null;
			pos++;
			continue;
		}

		if (char === '}') {
			const top = frames[frames.length - 1];
			expected = null;
			if (top?.kind === 'group') {
				frames.pop();
				expected = waiting.get(top) ?? null;
				// The first row starts behind the argument, as in `\begin{array}{cc}`.
				const outer = frames[frames.length - 1];
				if (top.argumentOf === '\\begin' && outer?.kind === 'environment') outer.rowStart = pos + 1;
			}
			pos++;
			continue;
		}

		expected = null;
		if (char === '&') {
			const top = frames[frames.length - 1];
			if (top?.kind === 'environment') top.cellsBefore++;
			pos++;
			continue;
		}

		if (char !== '\\') {
			pos++;
			continue;
		}

		const edge = /^\\(begin|end)\s*\{([^{}]*)(\}?)/.exec(rest);
		if (edge) {
			const [all, kind, name = '', closed] = edge;
			if (!closed) {
				frames.push({ kind: 'group', mode: 'name', argumentOf: `\\${kind}` });
				break;
			}
			const start = pos;
			pos += all.length;
			if (kind === 'begin') {
				frames.push({ kind: 'environment', name, start, cellsBefore: 0, rowStart: pos });
				if (ENVIRONMENTS_WITH_ARGUMENT.includes(name)) {
					const position = /^\s*\[[^\]]*\]/.exec(text.slice(pos));
					pos += position?.[0].length ?? 0;
					expected = { command: '\\begin', modes: ['name'] };
				}
			} else {
				closeEnvironment(frames, name);
			}
			continue;
		}

		if (rest.startsWith('\\\\')) {
			pos += rowBreakAtStart(rest);
			const top = frames[frames.length - 1];
			if (top?.kind === 'environment') {
				top.cellsBefore = 0;
				top.rowStart = pos;
			}
			continue;
		}

		const command = /^\\(?:[A-Za-z]+\*?|[^])?/.exec(rest)?.[0] ?? '\\';
		const modes = argumentsOf(command);
		if (modes) expected = { command, modes };
		pos += command.length;
	}

	const context = describe(frames);
	const unread = unreadAt(source, cursor);
	return unread ? { ...context, mode: 'name', argumentOf: unread.mark } : context;
}

/** A plain `{` inside `\text{...}` still holds text. */
function openGroup(outer: Frame | undefined, expected: ExpectedArguments | null): GroupFrame {
	const mode = expected?.modes[0];
	if (expected && mode) {
		return { kind: 'group', mode, argumentOf: mode === 'math' ? null : expected.command };
	}
	if (outer?.kind === 'group') return { kind: 'group', mode: outer.mode, argumentOf: outer.argumentOf };
	return { kind: 'group', mode: 'math', argumentOf: null };
}

function closeEnvironment(frames: Frame[], name: string): void {
	for (let index = frames.length - 1; index > 0; index--) {
		const frame = frames[index];
		if (frame?.kind === 'environment' && frame.name === name) {
			frames.length = index;
			return;
		}
	}
}

function describe(frames: Frame[]): TexContext {
	const environments = frames.filter((frame) => frame.kind === 'environment');
	const inner = environments[environments.length - 1];
	const last = frames[frames.length - 1];
	const group = last?.kind === 'group' ? last : null;
	return {
		mode: group?.mode ?? 'math',
		argumentOf: group?.argumentOf ?? null,
		environments: environments.flatMap((frame) => frame.name ?? []),
		braceDepth: inner ? frames.length - 1 - frames.lastIndexOf(inner) : 0,
		cellsBefore: inner?.cellsBefore ?? 0,
		rowStart: inner?.rowStart ?? 0,
		environmentStart: inner?.start ?? 0,
	};
}

function argumentsOf(command: string): TexMode[] | null {
	const name = command.slice(1).replace(/\*$/, '');
	return Object.prototype.hasOwnProperty.call(ARGUMENTS, name) ? (ARGUMENTS[name] ?? null) : null;
}

/** Whether the first argument of a command is not math, as in `\text{...}`. */
export function holdsWords(command: string): boolean {
	const [first = 'math'] = argumentsOf(command) ?? [];
	return first !== 'math';
}

function forEach(names: string[], modes: TexMode[]): Record<string, TexMode[]> {
	return Object.fromEntries(names.map((name) => [name, modes]));
}

/** Where the environment around the cursor ends: from its `\end` up to the closing brace. */
export function environmentEnd(source: string, cursor: number): { from: number; to: number } | null {
	const text = maskUnread(source);
	const edge = /\\(begin|end)\s*\{[^{}]*\}/g;
	edge.lastIndex = cursor;
	let depth = 0;
	for (let match = edge.exec(text); match; match = edge.exec(text)) {
		if (match[1] === 'begin') depth++;
		else if (depth-- === 0) return { from: match.index, to: match.index + match[0].length };
	}
	return null;
}
