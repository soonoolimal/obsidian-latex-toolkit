import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Typist } from '../typing';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const type = (text: string, keys: string): string => new Typist(text).type(keys).text;

describe('a comma in a citation', () => {
	it.each([
		['$\\ref{eq:1.1‸}$', ',', '$\\ref{eq:1.1, ‸}$'],
		['$\\ref{eq:1.1‸}$', ', ', '$\\ref{eq:1.1, ‸}$'],
		['$\\ref{eq:1.1‸}$', ',1.3', '$\\ref{eq:1.1, 1.3‸}$'],
		['$\\ref{eq:1.1‸1.3}$', ',', '$\\ref{eq:1.1, ‸1.3}$'],
		['$\\ref{eq:‸}$', ',', '$\\ref{eq:, ‸}$'],
		['$\\ref{eq:1.1‸}$', ', 1.3,2', '$\\ref{eq:1.1, 1.3, 2‸}$'],
		['See ‸', 'Eq. 1.1,1.3⇥.', 'See $\\ref{eq:1.1, 1.3}$.‸'],
		['See (‸)', 'Eq. 1.1,1.3⇥', 'See ($\\ref{eq:1.1, 1.3}$)‸'],
	])('typing %j, then %j gives %j', (text, keys, expected) => {
		expect(type(text, keys)).toBe(expected);
	});

	it('takes back the comma together with its space', () => {
		expect(type('$\\ref{eq:1.1‸}$', ',⌫')).toBe('$\\ref{eq:1.1‸}$');
		expect(type('$\\ref{eq:1.1‸}$', ',⌫1')).toBe('$\\ref{eq:1.11‸}$');
		expect(type('$\\ref{eq:1.1, 1.3‸}$', '⌫⌫⌫⌫')).toBe('$\\ref{eq:1.1‸}$');
		expect(type('$\\ref{eq:1.1, ‸1.3}$', '⌫')).toBe('$\\ref{eq:1.1‸1.3}$');
		// Outside a citation a comma and a space go one by one.
		expect(type('$f(x, ‸)$', '⌫')).toBe('$f(x,‸)$');
		expect(type('x, ‸', '⌫')).toBe('x,‸');
	});

	it.each([
		['$\\ref{eq:1.1‸}$', ' ', '$\\ref{eq:1.1‸}$'],
		['$\\ref{eq:‸}$', ' ', '$\\ref{eq:‸}$'],
		['$\\ref{eq:1‸.1}$', ' ', '$\\ref{eq:1‸.1}$'],
		['$\\ref{eq:1.1‸}$', ',  1.3', '$\\ref{eq:1.1, 1.3‸}$'],
		['$\\ref{eq:1.1‸}$', ' , 1.3 ', '$\\ref{eq:1.1, 1.3‸}$'],
		['$\\ref{eq:1.1, ‸}$', '   ', '$\\ref{eq:1.1, ‸}$'],
		['$\\ref{eq:b‸}$', '^ 2.1', '$\\ref{eq:b^2.1‸}$'],
	])('typing %j, then %j leaves the spaces out: %j', (text, keys, expected) => {
		expect(type(text, keys)).toBe(expected);
	});

	it.each([
		// A space outside the braces.
		['$\\ref{eq:1.1}‸$', ' ', '$\\ref{eq:1.1} ‸$'],
		['$\\ref{fig:1‸}$', ' ', '$\\ref{fig:1 ‸}$'],
		// Outside a citation.
		['$\\ref{eq:1.1}‸$', ',', '$\\ref{eq:1.1},‸$'],
		['$\\ref{fig:1‸}$', ',', '$\\ref{fig:1,‸}$'],
		['$f(x‸)$', ', y', '$f(x, y‸)$'],
		['x‸', ', y', 'x, y‸'],
		['$$\n\\ref{eq:1.1‸}\n$$', ',', '$$\n\\ref{eq:1.1,‸}\n$$'],
	])('typing %j, then %j stays plain: %j', (text, keys, expected) => {
		expect(type(text, keys)).toBe(expected);
	});
});
