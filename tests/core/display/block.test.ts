import { describe, expect, it } from 'vitest';
import { blockCss, isSize } from '../../../src/core/display/block';

describe('blockCss', () => {
	it('sets the size and lets a wide formula scroll', () => {
		expect(blockCss('1.1', true)).toBe(
			"body mjx-container[display='true'] { font-size: 1.1em; max-width: 100%; overflow-x: auto; overflow-y: hidden; }",
		);
	});

	it('leaves out what is not wanted', () => {
		expect(blockCss('', true)).toBe("body mjx-container[display='true'] { max-width: 100%; overflow-x: auto; overflow-y: hidden; }");
		expect(blockCss(' 1.25 ', false)).toBe("body mjx-container[display='true'] { font-size: 1.25em; }");
		expect(blockCss('', false)).toBe('');
	});

	it('does not put anything else into the rule', () => {
		expect(blockCss('1; color: red', false)).toBe('');
	});
});

describe('isSize', () => {
	it('takes a number, or nothing', () => {
		for (const size of ['1.1', '1', '0.9', ' 2 ', '']) expect(isSize(size)).toBe(true);
	});

	it('takes nothing else', () => {
		for (const size of ['0', '0.0', '1.1em', '110%', '-1', '1,1', '.9', 'large']) expect(isSize(size)).toBe(false);
	});
});
