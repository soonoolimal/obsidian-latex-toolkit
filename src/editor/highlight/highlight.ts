/** How formulas look while they are edited (docs/features.md 3.4). */
import type { Extension } from '@codemirror/state';
import { bracketTheme, markBrackets, markPairAtCursor } from './brackets';
import { dollarTheme, markDollars } from './dollars';
import { markFormulas } from './marks';
import { hideQuoteMarks, markLastLine, quoteMarkTheme } from './quote-marks';

export const formulaHighlight: Extension = [
	markFormulas([markBrackets, markPairAtCursor, markDollars, hideQuoteMarks, markLastLine]),
	bracketTheme,
	dollarTheme,
	quoteMarkTheme,
];
