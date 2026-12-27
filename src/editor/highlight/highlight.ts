/** The colours in formulas while they are edited (docs/features.md 1). */
import type { Extension } from '@codemirror/state';
import { bracketTheme, markBrackets, markPairAtCursor } from './brackets';
import { dollarTheme, markDollars } from './dollars';
import { markFormulas } from './marks';

export const formulaHighlight: Extension = [
	markFormulas([markBrackets, markPairAtCursor, markDollars]),
	bracketTheme,
	dollarTheme,
];
