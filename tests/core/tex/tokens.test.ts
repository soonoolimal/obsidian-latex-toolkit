import { describe, expect, it } from 'vitest';
import {
	CLOSING,
	CLOSING_OF,
	dropSpace,
	dropSpaces,
	endsFormula,
	isLength,
	isLongArrow,
	isOpening,
	maskUnread,
	rowBreakAtEnd,
	rowBreakAtStart,
	spacesAtEnd,
	takesOption,
	tokenize,
	unreadAt,
	unreadParts,
	VERBATIM,
} from '../../../src/core/tex/tokens';

describe('tokenize', () => {
	it('keeps a command and its backslash together', () => {
		expect(tokenize('\\alpha_i\\\\\\ x\\{')).toEqual(['\\alpha', '_', 'i', '\\\\', '\\ ', 'x', '\\{']);
	});
});

describe('what MathJax does not read', () => {
	/** `·` stands for a space that takes the place of a character, `▪` for a character of a `\verb`. */
	const mask = (source: string): string => {
		const masked = maskUnread(source);
		return [...masked].map((char, index) => (char === VERBATIM ? '▪' : char === ' ' && source.charAt(index) !== ' ' ? '·' : char)).join('');
	};

	it.each([
		['a % b\nc', 'a · ·\nc'],
		['a %', 'a ·'],
		['a \\\\% b\nc', 'a \\\\· ·\nc'],
		['a % } b\nc', 'a · · ·\nc'],
		['{a % b}\nc}', '{a · ··\nc}'],
		['x_{a % b}\nc}', 'x_{a · ··\nc}'],
		['% \\\nx', '· ·\nx'],
	])('takes a comment up to the end of its line: %j', (source, expected) => {
		expect(mask(source)).toBe(expected);
	});

	// MathJax takes an argument by counting braces, before it reads what is inside.
	it.each([
		['\\text{50% of} x', '\\text{50· ··} x'],
		['\\frac{a % {x}}{b}', '\\frac{a · ···}{b}'],
		['\\frac{a}{b % c}', '\\frac{a}{b · ·}'],
		['\\frac{a} {b % c}', '\\frac{a} {b · ·}'],
		['\\sqrt[3]{x % y}', '\\sqrt[3]{x · ·}'],
		['\\text{a {b % c} d}', '\\text{a {b · ·} d}'],
		['\\underbrace{x % \\} y}_{a}', '\\underbrace{x · ·· ·}_{a}'],
	])('ends a comment where the argument of a command ends: %j', (source, expected) => {
		expect(mask(source)).toBe(expected);
	});

	// The text of a `\verb` is something that MathJax shows, so it does not turn into spaces.
	it.each([
		['\\verb|a%b| c', '▪▪▪▪▪▪▪▪▪▪ c'],
		['\\verb |x| c', '▪▪▪▪▪▪▪▪▪ c'],
		['\\verb+\\\\+ \\\\', '▪▪▪▪▪▪▪▪▪ \\\\'],
		['\\verb|a\nb| c', '▪▪▪▪▪▪▪\n▪▪ c'],
		['\\verb1a1 b', '▪▪▪▪▪▪▪▪ b'],
	])('takes `\\verb` with its text: %j', (source, expected) => {
		expect(mask(source)).toBe(expected);
	});

	// MathJax refuses these. While the text is typed, nothing closes it yet.
	it.each([
		['a \\verb|x \\\\ b', 'a ▪▪▪▪▪▪▪▪▪▪▪▪'],
		['a \\verb|x\nb \\\\ c', 'a ▪▪▪▪▪▪▪\nb \\\\ c'],
		['a \\verb', 'a ▪▪▪▪▪'],
		['a \\verb  ', 'a ▪▪▪▪▪▪▪'],
		// MathJax looks for the mark on the next line as well. A tag there is still a tag.
		['a \\verb\n\\tag{1}', 'a ▪▪▪▪▪\n\\tag{1}'],
	])('takes the rest of the line where the text of a `\\verb` is not closed: %j', (source, expected) => {
		expect(mask(source)).toBe(expected);
	});

	it.each(['a \\% b', '5\\% of \\{x\\}', '\\verbatim x', 'x'])('leaves %j as it is', (source) => {
		expect(maskUnread(source)).toBe(source);
	});

	it('keeps lengths and line ends, and changes nothing the second time', () => {
		const source = 'a % b\n\\verb|x\ny| \\text{50% of} c';
		const masked = maskUnread(source);
		expect(masked).toHaveLength(source.length);
		expect(masked.split('\n').map((line) => line.length)).toEqual(source.split('\n').map((line) => line.length));
		expect(maskUnread(masked)).toBe(masked);
	});

	it('tells where the parts are', () => {
		expect(unreadParts('a % b\n\\verb|x| c \\verb+y')).toEqual([
			{ from: 2, to: 5, mark: '%', isOpen: true },
			{ from: 6, to: 14, mark: '\\verb', isOpen: false },
			{ from: 17, to: 24, mark: '\\verb', isOpen: true },
		]);
	});

	it.each([
		['a %‸ b', '%'],
		['a % b‸', '%'],
		['a % b‸\nc', '%'],
		['\\text{50% of‸} x', '%'],
		['\\verb|a‸b| c', '\\verb'],
		['\\ver‸b|ab| c', '\\verb'],
		['\\verb|ab‸', '\\verb'],
		['\\verb‸', '\\verb'],
		// Before it, and behind where it ends.
		['a ‸% b', null],
		['a % b\n‸c', null],
		['\\text{50% of}‸ x', null],
		['‸\\verb|ab| c', null],
		['\\verb|ab|‸ c', null],
		['a‸ b', null],
	])('tells which part holds the cursor of %j: %j', (marked, expected) => {
		expect(unreadAt(marked.replace('‸', ''), marked.indexOf('‸'))?.mark ?? null).toBe(expected);
	});

	it('is not among the tokens', () => {
		expect(tokenize('a %b\n\\alpha')).toEqual(['a', ' ', ' ', ' ', '\n', '\\alpha']);
		expect(tokenize('\\verb|(| x')).toEqual([...VERBATIM.repeat(8), ' ', 'x']);
	});
});

describe('commands with an option', () => {
	it.each(['\\xrightarrow', '\\xLeftrightarrow', '\\xmapsto', '\\xrightharpoonup', '\\xlongequal'])('%s is a long arrow', (command) => {
		expect(isLongArrow(command)).toBe(true);
		expect(takesOption(command)).toBe(true);
	});

	it.each(['\\sqrt', '\\cfrac', '\\smash'])('%s takes one', (command) => {
		expect(takesOption(command)).toBe(true);
		expect(isLongArrow(command)).toBe(false);
	});

	it.each(['\\rightarrow', '\\xi', '\\x', '\\left', '\\in', 'xrightarrow', ''])('%j takes none', (command) => {
		expect(takesOption(command)).toBe(false);
	});
});

describe('the brackets', () => {
	it('lists what closes each one', () => {
		expect(CLOSING_OF.get('(')).toBe(')');
		expect(CLOSING_OF.get('\\langle')).toBe('\\rangle');
		expect(CLOSING_OF.has('{')).toBe(false);
		expect(CLOSING.has('\\}')).toBe(true);
		expect(CLOSING.has('}')).toBe(false);
	});

	it.each([
		['(', 'x'],
		['[', ''],
		['\\{', '='],
		['\\langle', ''],
		['{', '\\frac'],
		['.', '\\left'],
		['|', '\\left'],
		[')', '\\left'],
		['(', '\\big'],
		['|', '\\Biggl'],
	])('%j after %j opens', (token, before) => {
		expect(isOpening(token, before)).toBe(true);
	});

	it.each([
		[')', 'x'],
		['|', 'x'],
		['x', '('],
		['(', '\\right'],
		['.', '\\right'],
		['|', '\\middle'],
		['|', '\\big'],
		['(', '\\bigr'],
		['\\left', 'x'],
	])('%j after %j does not open', (token, before) => {
		expect(isOpening(token, before)).toBe(false);
	});
});

describe('isLength', () => {
	it.each(['0.5em', '6pt', ' 1 ex ', '-0.2em', '.5em', '1,5em'])('takes %j', (text) => {
		expect(isLength(text)).toBe(true);
	});

	it.each(['', '0.5', 'em', '1rem', '1 em 2', '[1em]', '0..5em'])('refuses %j', (text) => {
		expect(isLength(text)).toBe(false);
	});
});

describe('the end of a row', () => {
	const atStart = (text: string): string => text.slice(0, rowBreakAtStart(text));

	it.each([
		['\\\\x', '\\\\'],
		['\\\\*x', '\\\\*'],
		['\\\\[0.5em]x', '\\\\[0.5em]'],
		['\\\\*[ -1,5 pt ]x', '\\\\*[ -1,5 pt ]'],
		// MathJax takes brackets with nothing in them as well.
		['\\\\[]x', '\\\\[]'],
		['\\\\*[]x', '\\\\*[]'],
		// MathJax takes a `[` for the gap only right behind `\\` or `\\*`.
		['\\\\ [0.5em]', '\\\\'],
		['\\\\\n[0.5em]', '\\\\'],
		['\\\\* [0.5em]', '\\\\*'],
		// A bracket that holds no length is the start of the next row.
		['\\\\[x]', '\\\\'],
		['\\\\[0,1]', '\\\\'],
		['\\\\[ ]', '\\\\'],
		// No row ends here.
		['x \\\\', ''],
		['\\[1em]', ''],
	])('%j ends its row with %j', (text, expected) => {
		expect(atStart(text)).toBe(expected);
	});

	it.each([
		['x \\\\', 2],
		['x \\\\*', 2],
		['x \\\\[0.5em]', 2],
		['x \\\\[]', 2],
		['\\\\\\\\', 2],
		['x', -1],
		['x \\\\ ', -1],
		['x \\\\ [0.5em]', -1],
		['x \\\\[y]', -1],
		// `\\` and `\[`, not `\` and `\\[`.
		['x\\\\\\[0.5em]', -1],
		['\\\\\\', -1],
	])('finds it at the end of %j: %j', (text, expected) => {
		expect(rowBreakAtEnd(text)).toBe(expected);
	});
});

describe('spaces at the end', () => {
	it.each([
		['x', 0],
		['x ', 1],
		['x  \t', 3],
		['', 0],
		['  ', 2],
		// The space of `\ ` is a part of the command.
		['x,\\ ', 0],
		['x,\\  ', 1],
		// After `\\`, a space is only a space.
		['x \\\\ ', 1],
		['x \\\\\\ ', 0],
		['x \\\\\\  ', 1],
	])('%j has %j', (text, expected) => {
		expect(spacesAtEnd(text)).toBe(expected);
	});

	it('drops them all, or only one', () => {
		expect(dropSpaces('x   ')).toBe('x');
		expect(dropSpaces('x,\\   ')).toBe('x,\\ ');
		expect(dropSpace('x  ')).toBe('x ');
		expect(dropSpace('x,\\ ')).toBe('x,\\ ');
		expect(dropSpace('x,\\  ')).toBe('x,\\ ');
		expect(dropSpace('x')).toBe('x');
		expect(dropSpace('x\t')).toBe('x\t');
	});
});

describe('endsFormula', () => {
	it.each(['x', 'x ', 'a = b', '\\frac{a}{b}', 'f(x)', '\\right)', '\\right.', 'x\\}', 'x^2', '\\alpha', '\\big)', 'a\n  b'])(
		'a formula stands at the end of %j',
		(text) => {
			expect(endsFormula(text)).toBe(true);
		},
	);

	it.each([
		// Nothing yet.
		...['', '  ', '\n'],
		// A cell or a row begins.
		...['a &', 'a & ', 'a \\\\', 'a \\\\ ', 'a \\\\*', 'a \\\\[0.5em]', 'a \\\\[0.5em] '],
		// A gap.
		...['a \\qquad', 'a \\quad ', 'a,\\ ', 'a \\;', 'a \\,'],
		// A bracket or a group opens.
		...['(', 'f(', '[', '\\{', '\\langle', '\\lVert ', '{', 'x_{', '\\frac{', '\\left(', '\\left.', '\\left|', '\\bigl[', '\\Big('],
		// An environment begins.
		...['\\begin{align}', '\\begin{align*} ', '\\begin{array}{cc}', '\\begin{array}[t]{cc}', '\\begin{alignat}{2}'],
	])('no formula stands at the end of %j', (text) => {
		expect(endsFormula(text)).toBe(false);
	});
});
