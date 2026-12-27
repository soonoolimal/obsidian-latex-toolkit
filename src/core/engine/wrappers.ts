/**
 * Puts accents and fonts on the symbol after them: `hatbfx` becomes `\hat{\mathbf{x}}`.
 * Until a symbol follows they are open, as in `\hat{\mathbf{‸}}`, and take in whatever is typed.
 */
import type { NameTable } from '../snippets/table';
import type { Piece } from './cut';
import { firstSymbolLength } from './symbol';
import type { TemplatePart } from './template';

export interface Wrapped {
	parts: TemplatePart[];
	/** Number of pieces that it stands for. */
	length: number;
}

interface Target extends Wrapped {
	/** The symbol, or a hole for it. */
	symbol: TemplatePart[];
	/** What else the piece writes, such as `_{$1}$0($1)$2` of `grad`. */
	parts: TemplatePart[];
	/** Whether `\mathbf` works on it. It does nothing to `\alpha` or `\mathcal{L}`. */
	isLatin: boolean;
	kind: 'symbol' | 'digit' | 'hole' | 'prefixed';
}

/** @returns `null` for a prefix without a symbol, as in `x_{odd}`. The letters then stay. */
export function wrap(pieces: Piece[], index: number, table: NameTable): Wrapped | null {
	const target = readTarget(pieces, index, table);
	return target && { parts: [...target.symbol, ...target.parts], length: target.length };
}

function readTarget(pieces: Piece[], index: number, table: NameTable): Target | null {
	const piece = pieces[index];
	if (!piece || piece.kind === 'literal') return null;
	const output = piece.kind === 'name' ? table.outputOf(piece.typed) : null;
	switch (output?.kind) {
		case 'wrapper': {
			const next = readTarget(pieces, index + 1, table);
			if (output.isPrefix && next?.kind !== 'symbol') return null;
			const target = next && next.kind !== 'prefixed' ? next : OPEN;
			const length = target.length + 1;
			if (output.isPrefix) {
				return { ...target, symbol: [output.command, ...target.symbol], length, kind: 'prefixed' };
			}
			const isBold = output.command === '\\mathbf';
			const command = isBold && !target.isLatin ? '\\boldsymbol' : output.command;
			return {
				...target,
				symbol: [`${command}{`, ...target.symbol, '}'],
				length,
				isLatin: target.isLatin && !FONTS.includes(output.command),
				kind: 'symbol',
			};
		}
		case 'text':
			return splitSymbol([output.text]);
		case 'template':
			// `hat{` is for several symbols.
			return output.parts[0] === '{' ? { ...OPEN, length: 1 } : splitSymbol(output.parts);
		default:
			return splitSymbol([piece.typed]);
	}
}

/** No symbol yet. */
const OPEN: Target = { symbol: [{ number: 0, placeholder: '' }], parts: [], length: 0, isLatin: true, kind: 'hole' };

const FONTS = ['\\mathbf', '\\mathrm', '\\mathcal', '\\mathbb', '\\boldsymbol'];

function splitSymbol([first, ...rest]: TemplatePart[]): Target | null {
	if (typeof first !== 'string') return null;
	const length = firstSymbolLength(first);
	if (length === 0) return null;
	const symbol = first.slice(0, length);
	return {
		symbol: [symbol],
		parts: length < first.length ? [first.slice(length), ...rest] : rest,
		length: 1,
		isLatin: /^[A-Za-z0-9]$/.test(symbol),
		kind: /^[0-9]$/.test(symbol) ? 'digit' : 'symbol',
	};
}
