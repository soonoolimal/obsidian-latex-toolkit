/**
 * Asks MathJax how large `\left` draws a bracket. The sizes differ between its versions, so they
 * are not written down here.
 */
import { FIXED_SIZES, type FixedSize } from '../core/engine/brackets';
import { tokenize } from '../core/tex/tokens';
import type { MeasureBrackets } from '../editor/brackets/resize';
import { getMathJax } from './mathjax';

export const measureBrackets: MeasureBrackets = (formula, kind) => {
	const signs = [...bracketsIn(formula)];
	// `\left.` draws nothing, so the other side tells the size.
	const isLast = signs[0] === '.';
	const sign = isLast ? signs[signs.length - 1] : signs[0];
	try {
		const drawn = drawBrackets(formula, kind);
		const step = stepOf(isLast ? drawn[drawn.length - 1] : drawn[0]);
		if (step === null) return null;
		let size: FixedSize = '';
		for (const command of FIXED_SIZES.slice(1)) {
			const fixed = stepOf(drawBrackets(command + sign, kind)[0]);
			// MathJax has steps between the fixed sizes. They are closer to the smaller one.
			if (fixed !== null && fixed <= step) size = command;
		}
		return size;
	} catch {
		// MathJax throws while it still has to load a font.
		return null;
	}
};

/** What stands behind the `\left` and `\right` of a formula. */
function* bracketsIn(formula: string): Generator<string> {
	const tokens = tokenize(formula);
	for (const [index, token] of tokens.entries()) {
		if (token === '\\left' || token === '\\right') yield tokens[index + 1] ?? '';
	}
}

function drawBrackets(formula: string, kind: 'inline' | 'block'): Element[] {
	const drawn = getMathJax()?.tex2chtml?.(formula, { display: kind === 'block' });
	return drawn ? Array.from(drawn.querySelectorAll('mjx-mo')) : [];
}

/**
 * How many steps larger than normal a bracket is.
 *
 * Every step has a class of its own: `TEX-S1` to `TEX-S4` in MathJax 3, and `NCM-SO`, `NCM-LO`,
 * `NCM-S3` to `NCM-S7` in MathJax 4. Beyond them, a bracket is put together from parts.
 */
function stepOf(bracket: Element | undefined): number | null {
	if (bracket?.querySelector('mjx-stretchy-v')) return Infinity;
	const character = bracket?.querySelector('mjx-c');
	if (!character) return null;
	const [, step = '0'] = /-(S\d|SO|LO)\b/.exec(character.className) ?? [];
	return { SO: 1, LO: 2 }[step] ?? Number(step.replace('S', ''));
}
