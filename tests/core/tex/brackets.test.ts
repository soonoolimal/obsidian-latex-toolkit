import { describe, expect, it } from 'vitest';
import { type Bracket, closingAfter, openBrackets } from '../../../src/core/tex/brackets';

describe('openBrackets', () => {
	it.each<[string, Bracket[]]>([
		['x', []],
		['(a)[', ['bracket']],
		['\\frac{a}{\\left(b', ['brace', 'left']],
		['\\left[0,1\\right)', []],
		['\\{ x \\}', []],
		['{(}', []],
		['\\\\[0.5em]', []],
		['\\left|x\\right|(', ['bracket']],
		['(a % )', ['bracket']],
		['\\text{50% of}', []],
		['\\verb|(|', []],
	])('finds what is open after %j', (source, expected) => {
		expect(openBrackets(source)).toEqual(expected);
	});
});

describe('closingAfter', () => {
	/** `‸` marks the position. Returns the text up to where the innermost bracket closes. */
	function leave(text: string): string | null {
		const [before = '', after = ''] = text.split('‸');
		const depth = openBrackets(before).length;
		const length = closingAfter(before, after, (open) => open.length < depth);
		return length === null ? null : after.slice(0, length);
	}

	it.each([
		['(a‸)b', ')'],
		['\\left(a‸ + (b)\\right) + c', ' + (b)\\right)'],
		['\\frac{a‸}{b}', '}'],
		['{a‸\\begin{matrix}1&2\\\\3\\end{matrix}}', '\\begin{matrix}1&2\\\\3\\end{matrix}}'],
		['(a‸ & b)', null],
		['(a‸ \\\\ b)', null],
		['(a‸\\end{matrix})', null],
		// The two sides are one text: the comment ends at the brace that opens before the position.
		['\\text{50‸% of} b', '% of}'],
		['(a‸ % )\n) b', ' % )\n)'],
	])('%j', (text, expected) => {
		expect(leave(text)).toBe(expected);
	});

	/** Returns the text up to the first place where no bracket is open. */
	function pass(text: string): string | null {
		const [before = '', after = ''] = text.split('‸');
		const length = closingAfter(before, after, (open) => open.length === 0);
		return length === null ? null : after.slice(0, length);
	}

	it.each([
		['x‸_i y', '_i'],
		['x‸_{i} y', '_{i}'],
		['x‸_ + y', '_ +'],
		['x‸^\t2', '^\t2'],
		['x‸_\ny', null],
		['x‸_ \ny', null],
		['x‸_ % i\ny', null],
		['x‸_', null],
		['x‸_ & y', null],
	])('does not stop between a script sign and its symbol: %j', (text, expected) => {
		expect(pass(text)).toBe(expected);
	});
});
