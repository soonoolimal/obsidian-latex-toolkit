import { describe, expect, it } from 'vitest';
import { beforeLastOpening, behindNextClosing } from '../../../src/core/tex/tabout';

/** `‸` marks the position in the source, and the one that is found. */
function go(find: typeof behindNextClosing, text: string): string | null {
	const pos = text.indexOf('‸');
	const source = text.replace('‸', '');
	const found = find(source, pos);
	return found === null ? null : `${source.slice(0, found)}‸${source.slice(found)}`;
}

describe('behindNextClosing', () => {
	it.each<[string, string | null]>([
		['f(x‸)y', 'f(x)‸y'],
		['‸E_{a}=b', 'E_{a}‸=b'],
		['\\frac{a‸}{b}', '\\frac{a}‸{b}'],
		['1_{[0,1)‸}', '1_{[0,1)}‸'],
		['\\left| x‸\\right.y', '\\left| x\\right.‸y'],
		['\\left(x‸\\right)y', '\\left(x\\right)‸y'],
		['\\big(x‸\\big)y', '\\big(x\\big)‸y'],
		['\\{x‸\\}y', '\\{x\\}‸y'],
		['x‸ \\right', 'x \\right‸'],
		['x‸ \\right y', 'x \\right‸ y'],
		['‸x\\left)y', null],
		['‸x|y', null],
		['‸a \\end{align}', null],
		['a‸ \\begin{matrix}(b)\\end{matrix}', 'a \\begin{matrix}(b)‸\\end{matrix}'],
		['\\begin{mat‸}', '\\begin{mat}‸'],
		['(x)‸y', null],
		['f(x‸ % )\n)y', 'f(x % )\n)‸y'],
		['\\text{50‸% of} b', '\\text{50% of}‸ b'],
		['x‸ \\verb|)| y', null],
	])('%j leads to %j', (text, expected) => {
		expect(go(behindNextClosing, text)).toBe(expected);
	});
});

describe('beforeLastOpening', () => {
	it.each<[string, string | null]>([
		['f(x‸)y', 'f‸(x)y'],
		['E_{a}=b‸', 'E_‸{a}=b'],
		['a\\left(x‸\\right)', 'a‸\\left(x\\right)'],
		['a\\big[x‸\\big]', 'a‸\\big[x\\big]'],
		['a\\left. x\\right| y‸', 'a‸\\left. x\\right| y'],
		['(a \\begin{matrix}b‸', '‸(a \\begin{matrix}b'],
		['a+b‸', null],
	])('%j leads to %j', (text, expected) => {
		expect(go(beforeLastOpening, text)).toBe(expected);
	});
});
