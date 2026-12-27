/** Puts a subscript or superscript on the symbol before it. */
import { needsSpace } from './space';
import { type ScriptMark, symbolBefore } from './symbol';
import type { TemplatePart } from './template';

export interface Attached {
	parts: TemplatePart[];
	/** The part of the source that `parts` replace. */
	replaces: { from: number; to: number };
	/** Whether a digit can be a subscript of the symbol. */
	isLetter: boolean;
	/** Whether the symbol had scripts already. */
	hasScripts: boolean;
}

/**
 * A symbol cannot have two subscripts, so the content joins the one that is there.
 *
 * @param floor What stands before this position cannot be changed.
 * @returns `null` when there is no symbol, as after `=`.
 */
export function attach(source: string, mark: ScriptMark, content: TemplatePart[], floor: number): Attached | null {
	const symbol = symbolBefore(source);
	if (!symbol) return null;
	const { isLetter, scripts, primeEnd } = symbol;
	const found = { isLetter, hasScripts: Object.keys(scripts).length > 0 };
	const script = scripts[mark];

	if (!script) {
		// `x'_{i}^{2}` is an error, because the prime is a superscript too. `x'^{2}_{i}` is not.
		const other = scripts['_'];
		const at = mark === '^' && other && primeEnd >= 0 && primeEnd <= other.start ? primeEnd : source.length;
		if (at < floor) return null;
		return { ...found, parts: [`${mark}{`, ...content, '}'], replaces: { from: at, to: at } };
	}

	const { from, to } = script.content;
	if (script.start < floor) return null;
	const old = source.slice(from, to);
	const [first] = content;
	const joined = typeof first === 'string' && needsSpace(old, first, null) ? [' ', ...content] : content;
	return script.hasBraces
		? { ...found, parts: joined, replaces: { from: to, to } }
		: { ...found, parts: [`{${old}`, ...joined, '}'], replaces: { from, to } };
}
