import { describe, expect, it } from 'vitest';
import { applyChanges } from '../../../src/core/equations/number';
import { captionsNotice, formatCaptions } from '../../../src/core/text/captions';

const CLASSES = { breaks: ['caption'], items: ['math-caption'] };
const C = '<span class="caption">';
const M = '<span class="math-caption">';

function format(text: string): string {
	return applyChanges(text, formatCaptions(text, CLASSES).changes);
}

describe('the shape of a caption', () => {
	it.each([
		[`${C}a\n</span>`, `${C}a\n</span>`],
		[`${C}a</span>`, `${C}a\n</span>`],
		[`${C}\na\n</span>`, `${C}a\n</span>`],
		[`${C} a </span>`, `${C}a\n</span>`],
		[`${C}\n\ta\nb</span> c`, `${C}a\nb\n</span> c`],
		[`${M}(a). x.</span>`, `${M}(a). x.\n</span>`],
		[`${M}\n(a). x.\n(b). y.\n</span>`, `${M}(a). x.\n(b). y.\n</span>`],
		[`> ${C}\n> a\n> </span>`, `> ${C}a\n> </span>`],
		[`> ${C}a</span>`, `> ${C}a\n> </span>`],
		[`- ${C}a</span>`, `- ${C}a\n  </span>`],
		[`text ${C}a</span> text`, `text ${C}a\n</span> text`],
		[`${C}a <span style="color: red;">b</span></span>`, `${C}a <span style="color: red;">b</span>\n</span>`],
		[`${C}a</span>\n${C}b</span>`, `${C}a\n</span>\n${C}b\n</span>`],
		[`${C}a \`</span>\` b</span>`, `${C}a \`</span>\` b\n</span>`],
		[`${C}a</span>\r\n\r\n${C}b\r\n</span>`, `${C}a\r\n</span>\r\n\r\n${C}b\r\n</span>`],
		[`1. ${C}a</span>`, `1. ${C}a\n   </span>`],
		[`> - ${C}a</span>`, `> - ${C}a\n>   </span>`],
		[`<span id="x" class='caption big'>a</span>`, `<span id="x" class='caption big'>a\n</span>`],
	])('%j becomes %j', (text, expected) => {
		expect(format(text)).toBe(expected);
	});

	it.each([
		`${C}</span>`,
		`${C}\n</span>`,
		`${C}a`,
		`${C}a\n\n</span>`,
		`> ${C}a\n>\n> </span>`,
		'<span class="h4">a</span>',
		'<span style="color: red;">a</span>',
		`\`${C}a</span>\``,
		`\`\`\`\n${C}a</span>\n\`\`\``,
		`---\nx: ${C}a</span>\n---`,
		`$${C}a</span>$`,
		`| x | ${C}a</span> |\n|---|---|`,
		`> | x | ${M}(a). y</span> |`,
		`# Title ${C}a</span>`,
		`<SPAN class="caption">a</SPAN>`,
		`<span class="captions">a</span>`,
	])('leaves %j alone', (text) => {
		expect(formatCaptions(text, CLASSES).changes).toEqual([]);
	});

	it('counts one change for each caption', () => {
		expect(formatCaptions(`${C}a</span>\n\n${C}b\n</span>\n\n${M}(a). x</span>`, CLASSES).changes).toHaveLength(2);
	});
});

describe('line breaks in a caption', () => {
	it.each([
		[`${C}a, <br> b\n</span>`, `${C}a,<br>b\n</span>`],
		[`${C}a <br>b<br> c\n</span>`, `${C}a<br>b<br>c\n</span>`],
		[`${C}a <br/> b\n</span>`, `${C}a<br/>b\n</span>`],
		[`${C}a <br>\nb\n</span>`, `${C}a<br>\nb\n</span>`],
		[`${C}a $x <br> y$ b\n</span>`, `${C}a $x <br> y$ b\n</span>`],
		[`${C}a \`x <br> y\` b\n</span>`, `${C}a \`x <br> y\` b\n</span>`],
		[`${M}(a). x. <br> y.\n</span>`, `${M}(a). x. <br> y.\n</span>`],
	])('%j becomes %j', (text, expected) => {
		expect(format(text)).toBe(expected);
	});
});

describe('the items of a caption', () => {
	it.each([
		['(a). x', '(a). x.'],
		['(a). x.', '(a). x.'],
		['(a). x\n(b). y', '(a). x.\n(b). y.'],
		['(a). x (b). y', '(a). x. (b). y.'],
		['(a). x. (b). $y$ (c). z', '(a). x. (b). $y$. (c). z.'],
		['(a). x?', '(a). x?'],
		['(a). x!', '(a). x!'],
		['(a). x:', '(a). x:'],
		['(a). x,', '(a). x,'],
		['(a). x;', '(a). x;'],
		['(a). 설명', '(a). 설명.'],
		['(a). x ($y$)', '(a). x ($y$).'],
		['(a). x (y.)', '(a). x (y.)'],
		['(a). **x**', '(a). **x**.'],
		['(a). **x.**', '(a). **x.**'],
		['(a). <span style="color: red;">x</span>', '(a). <span style="color: red;">x</span>.'],
		['(a). x<br> (b). y', '(a). x.<br> (b). y.'],
		['(a). \n(b). y', '(a). \n(b). y.'],
		['(a).', '(a).'],
		['x', 'x'],
		['x (a). y', 'x (a). y.'],
		['(a). x <br>', '(a). x. <br>'],
		['(a). x. <br>', '(a). x. <br>'],
		['(a). x $y.$', '(a). x $y.$'],
		['(a). x `y`', '(a). x `y`.'],
		['(a). "x"', '(a). "x".'],
		['(a). "x."', '(a). "x."'],
		['(a). x…', '(a). x…'],
	])('end with a period: %j becomes %j', (body, expected) => {
		expect(format(`${M}${body}\n</span>`)).toBe(`${M}${expected}\n</span>`);
	});

	it.each([
		['(a). x. (c). y.', '(a). x. (b). y.'],
		['(a). x.\n(a). y.\n(a). z.', '(a). x.\n(b). y.\n(c). z.'],
		['(b). x. (d). y.', '(b). x. (c). y.'],
		['(1). x. (3). y.', '(1). x. (2). y.'],
		['(9). x. (9). y.', '(9). x. (10). y.'],
		['(A). x. (C). y.', '(A). x. (B). y.'],
		['(a). x. (b). y.', '(a). x. (b). y.'],
		['(a). x. (1). y.', '(a). x. (1). y.'],
		['(a). x. (B). y.', '(a). x. (B). y.'],
		['(z). x. (z). y.', '(z). x. (z). y.'],
		['(a). $f (c). g$. (c). y.', '(a). $f (c). g$. (b). y.'],
		['(a). `(c). ` x. (c). y.', '(a). `(c). ` x. (b). y.'],
		['(a). see f(c). (c). y.', '(a). see f(c). (b). y.'],
		['(a). costs $5. (c). costs $6.', '(a). costs $5. (b). costs $6.'],
		['(c). x. (a). y.', '(c). x. (d). y.'],
	])('are counted on from the first: %j becomes %j', (body, expected) => {
		expect(format(`${M}${body}\n</span>`)).toBe(`${M}${expected}\n</span>`);
	});

	it('keeps the marks of a callout', () => {
		expect(format(`> ${M}(a). x\n> (c). y</span>`)).toBe(`> ${M}(a). x.\n> (b). y.\n> </span>`);
	});
});

describe('the notice', () => {
	it.each([
		[0, 'No captions to fix.'],
		[1, 'Fixed 1 caption.'],
		[3, 'Fixed 3 captions.'],
	])('for %i captions is %s', (count, expected) => {
		expect(captionsNotice(count)).toBe(expected);
	});
});

describe('running it again', () => {
	it.each([
		`${C}a <br> b</span>`,
		`${M}(a). x <br> (c). y</span>`,
		`> ${M}\n> (a). x\n> (a). $y$</span>`,
		`- ${C}\n  a\n  </span>`,
		`${M}(a). "x" (b). **y** (c). <span style="color: red;">z</span></span>`,
		`${C}a</span>\r\n${M}(1). x\r\n(1). y</span>`,
	])('changes nothing more: %j', (text) => {
		const once = format(text);
		expect(once).not.toBe(text);
		expect(format(once)).toBe(once);
	});
});
