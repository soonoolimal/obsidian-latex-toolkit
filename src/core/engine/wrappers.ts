/** Puts accents and fonts on the symbol after them: `hatbfx` becomes `\hat{\mathbf{x}}`. */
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
	/** The symbol, or the hole of `hat{`. */
	symbol: TemplatePart[];
	/** What else the piece writes, such as `_{$1}$0($1)$2` of `grad`. */
	parts: TemplatePart[];
	/** Whether `\mathbf` works on it. It does nothing to `\alpha` or `\mathcal{L}`. */
	isLatin: boolean;
	kind: 'symbol' | 'digit' | 'hole' | 'prefixed';
}

/** @returns `null` when no symbol follows, as in `hat+`. The letters then stay. */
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
			const target = readTarget(pieces, index + 1, table);
			if (!target || target.kind === 'prefixed') return null;
			const length = target.length + 1;
			if (output.isPrefix) {
				if (target.kind !== 'symbol') return null;
				return { ...target, symbol: [output.command, ...target.symbol], length, kind: 'prefixed' };
			}
			const isBold = output.command === '\\mathbf';
			const command = isBold && !target.isLatin ? '\\boldsymbol' : output.command;
			return {
				...target,
				symbol: [`${command}{`, ...target.symbol, '}'],
				length,
				isLatin: target.isLatin && !FONTS.includes(output.command),
			};
		}
		case 'text':
			return splitSymbol([output.text]);
		case 'template': {
			const [first, hole, last] = output.parts;
			if (first === '{' && last === '}' && hole !== undefined) {
				return { symbol: [hole], parts: [], length: 1, isLatin: true, kind: 'hole' };
			}
			return splitSymbol(output.parts);
		}
		default:
			return splitSymbol([piece.typed]);
	}
}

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
