/**
 * Cuts typed letters into names (docs/editing-rules.md 2.2): the fewest pieces win.
 */
import type { NameTable } from '../snippets/table';

export interface Piece {
	/** The letters as typed. */
	typed: string;
	/**
	 * `letter` is a character that is not part of a name. `command` was typed with its `\`.
	 * `literal` stays as typed, whatever it is.
	 */
	kind: 'name' | 'letter' | 'command' | 'literal';
}

/** The best way to cut the rest of the letters, given its first piece. */
interface Cut {
	length: number;
	isName: boolean;
	count: number;
	splits: number;
	next: Cut | null;
}

/**
 * A command typed with its backslash, such as `\alpha`, `\\` or an unfinished `\`.
 * `\left|` counts as one, because its `|` is a bracket and not a name.
 */
const COMMAND = /\\(?:(?:left|right|middle|[bB]igg?[lmr]?)(?:\\(?:[A-Za-z]+|[^])|[^A-Za-z\\\s])|[A-Za-z]+|[^])?/g;

/**
 * @param literal The first `literal` letters were already in the note and have been left alone.
 * They only become part of a name that also holds a letter typed after them.
 */
export function cut(typed: string, table: NameTable, literal = 0): Piece[] {
	const pieces: Piece[] = [];
	let start = 0;
	for (const command of typed.matchAll(COMMAND)) {
		pieces.push(...cutLetters(typed.slice(start, command.index), table, literal - start));
		pieces.push({ typed: command[0], kind: 'command' });
		start = command.index + command[0].length;
	}
	pieces.push(...cutLetters(typed.slice(start), table, literal - start));
	return pieces;
}

function cutLetters(letters: string, table: NameTable, literal: number): Piece[] {
	// options[i] holds the best cut of letters[i..] for each length of its first piece.
	const options: Cut[][] = [];
	for (let start = letters.length - 1; start >= 0; start--) {
		const found: Cut[] = [];
		const limit = Math.min(table.longest, letters.length - start);
		for (let length = limit; length > 0; length--) {
			const end = start + length;
			const piece = letters.slice(start, end);
			const isName = end > literal && table.names.has(piece);
			if (length > 1 && !isName) continue;
			const next = best(options[end] ?? [], piece, letters, end, table);
			found.push({
				length,
				isName,
				count: 1 + (next?.cut.count ?? 0),
				splits: next?.splits ?? 0,
				next: next?.cut ?? null,
			});
		}
		options[start] = found;
	}

	const pieces: Piece[] = [];
	let position = 0;
	let piece = best(options[0] ?? [], '', letters, 0, table)?.cut ?? null;
	while (piece) {
		pieces.push({
			typed: letters.slice(position, position + piece.length),
			kind: piece.isName ? 'name' : 'letter',
		});
		position += piece.length;
		piece = piece.next;
	}
	return pieces;
}

/** Fewest pieces, then most pairs listed in `SPLIT`, then the longer piece in front. */
function best(
	options: Cut[],
	left: string,
	letters: string,
	start: number,
	table: NameTable,
): { cut: Cut; splits: number } | null {
	let found: { cut: Cut; splits: number } | null = null;
	for (const cut of options) {
		const splits = cut.splits + (table.isSplit(left, letters.slice(start, start + cut.length)) ? 1 : 0);
		// Longer first pieces come first in `options`, so they win a tie.
		if (!found || cut.count < found.cut.count || (cut.count === found.cut.count && splits > found.splits)) {
			found = { cut, splits };
		}
	}
	return found;
}
