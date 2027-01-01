import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Typist } from './typing';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

/** Types into a note. `↵` is Enter, `⌫` Backspace. */
function type(keys: string, text = '‸', pause?: number): string {
	return new Typist(text, pause).type(keys).text;
}

describe('Enter in a caption', () => {
	const open = '<span class="caption">';

	it.each([
		[`${open}a‸b`, `${open}a<br>‸b`],
		[`${open}a, ‸b`, `${open}a,<br>‸b`],
		[`${open}a ‸  b`, `${open}a<br>‸b`],
		[`${open}a‸`, `${open}a<br>‸`],
		[`> ${open}a ‸b`, `> ${open}a<br>‸b`],
		[`x ${open}a <span style="color: red;">b</span> ‸c`, `x ${open}a <span style="color: red;">b</span><br>‸c`],
		[`${open}a <span style="color: red;">b ‸c</span> d`, `${open}a <span style="color: red;">b<br>‸c</span> d`],
		[`<span class='wide caption' id="x">a ‸b`, `<span class='wide caption' id="x">a<br>‸b`],
		[`${open}a ‸b c‸ d`, `${open}a<br>‸d`],
		[`${open}a\nb ‸c`, `${open}a\nb<br>‸c`],
	])('writes <br> and takes the spaces around it: %s', (text, expected) => {
		expect(type('↵', text)).toBe(expected);
	});

	it.each([
		['a ‸b'],
		[`${open}a</span> ‸b`],
		['<span class="captions">a ‸b'],
		[`${open}a\n\n‸b`],
		[`${open}a $x ‸y$ b`],
		[`${open}a \`x ‸y\` b`],
		[`‸${open}a`],
		// A tag in code or in a formula is no tag.
		[`\`${open}\` a ‸b`],
		[`$${open}$ a ‸b`],
	])('leaves Enter alone elsewhere: %s', (text) => {
		expect(type('↵', text)).toBe(text.replace('‸', '\n‸'));
	});

	it('gives back what was there on Backspace, and on Ctrl+Z', () => {
		expect(type('↵⌫', `${open}a, ‸ b`)).toBe(`${open}a,  ‸b`);
		expect(type('↵↶', `${open}a, ‸ b`)).toBe(`${open}a, ‸ b`);
		expect(type('↵x⌫⌫', `${open}a ‸b`)).toBe(`${open}a<br‸b`);
	});

	it('goes on with names after it', () => {
		expect(type('↵mkx', `${open}a ‸b`)).toBe(`${open}a<br>$x‸$b`);
		expect(type('css-captionab↵c')).toBe(`${open}ab<br>c‸\n</span>`);
	});
});

describe('Enter in a caption with items', () => {
	const open = '<span class="math-caption">';

	it.each([
		[`${open}(a). x‸\n</span>`, `${open}(a). x\n(b). ‸\n</span>`],
		[`${open}(a). x.\n(b). y. ‸\n</span>`, `${open}(a). x.\n(b). y.\n(c). ‸\n</span>`],
		[`${open}(a). x. (b). y.‸`, `${open}(a). x. (b). y.\n(c). ‸`],
		[`${open}(a). x ‸ y.\n</span>`, `${open}(a). x\n(b). ‸y.\n</span>`],
		[`${open}(a). x‸</span> z`, `${open}(a). x\n(b). ‸</span> z`],
		[`${open}(a). ($\\ref{eq:1.2}$).‸`, `${open}(a). ($\\ref{eq:1.2}$).\n(b). ‸`],
		[`${open}(1). x‸`, `${open}(1). x\n(2). ‸`],
		[`> ${open}(a). x‸\n> </span>`, `> ${open}(a). x\n> (b). ‸\n> </span>`],
		[`- ${open}(a). x‸`, `- ${open}(a). x\n  (b). ‸`],
	])('starts a new line with the next label: %s', (text, expected) => {
		expect(type('↵', text)).toBe(expected);
	});

	it.each([
		[`${open}(a). x.\n</span>‸`],
		[`${open}(a). x.\n\n(b). y‸`],
		[`${open}(a). $x‸$.`],
		[`${open}x‸`],
		[`${open}‸(a). x.`],
		[`${open}(z). x‸`],
		['<span class="other">(a). x‸'],
		// A label in code or in a formula is no label.
		[`${open}x \` (a). \` y‸`],
		[`\`${open}\` (a). x‸`],
	])('leaves Enter alone elsewhere: %s', (text) => {
		expect(type('↵', text)).toBe(text.replace('‸', '\n‸'));
	});

	it('gives back what was there on Backspace, and on Ctrl+Z', () => {
		expect(type('↵⌫', `${open}(a). x ‸y`)).toBe(`${open}(a). x ‸y`);
		expect(type('↵↶', `${open}(a). x ‸y`)).toBe(`${open}(a). x ‸y`);
	});

	it('works from the template on', () => {
		expect(type('css-math-caption⇥x.↵y.↵z.⇥?')).toBe(`${open}(a). x.\n(b). y.\n(c). z.\n</span>?‸`);
	});
});
