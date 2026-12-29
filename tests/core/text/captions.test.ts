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
		[`1. ${C}a</span>`, `1. ${C}a\n   </span>`],
		[`> - ${C}a</span>`, `> - ${C}a\n>   </span>`],
		[`<span id="x" class='caption big'>a</span>`, `<span id="x" class='caption big'>a\n</span>`],
		// A caption that opens on the line where another one closes: that line starts as the first one makes it start.
		[`> ${C}a</span> ${C}b</span>`, `> ${C}a\n> </span> ${C}b\n> </span>`],
		[`- ${C}a\n</span> ${C}b</span>`, `- ${C}a\n  </span> ${C}b\n  </span>`],
		[`\t${C}a\n</span> ${M}(a). x.</span>`, `\t${C}a\n\t</span> ${M}(a). x.\n\t</span>`],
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
		// The title of a callout is one line too.
		`> [!note] ${C}a</span>\n> text`,
		`> [!note]- Title ${C}a</span>`,
		// A code block ends the paragraph, so the caption is not closed in it.
		`${C}a\n\`\`\`\n</span>\n\`\`\``,
		`${C}a <br> b\n\`\`\`\nc <br> d\n\`\`\`\ne</span>`,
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
		// The spaces that start a line indent it.
		[`- ${C}a <br>\n  <br> b\n  </span>`, `- ${C}a<br>\n  <br>b\n  </span>`],
		[`> ${C}a\n> <br> b\n> </span>`, `> ${C}a\n> <br>b\n> </span>`],
		[`${C}a\n <br> \nb\n</span>`, `${C}a\n <br>\nb\n</span>`],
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
		// A reference at the end of a sentence is no label, before the period and after it.
		['(a). x. (b). the same as (a)', '(a). x. (b). the same as (a).'],
		['(a). x. (b). the same as (a).', '(a). x. (b). the same as (a).'],
		['(a). by (1) (b). by (2)', '(a). by (1). (b). by (2).'],
		['(a). as in (b)\n(b). y', '(a). as in (b).\n(b). y.'],
		// On a line of its own, a period would make a label of it.
		['(a). as in\n(b)\n(b). y', '(a). as in\n(b)\n(b). y.'],
		// The period stands behind the text, in front of a `<br>` on a line of its own.
		['(a). x\n<br>\n(b). y', '(a). x.\n<br>\n(b). y.'],
		['(a). x \n <br> \n(b). y', '(a). x. \n <br> \n(b). y.'],
		['(a). x <br> <br>', '(a). x. <br> <br>'],
		// Behind a block formula, a period would stand below it.
		['(a). x:\n$$\ny\n$$\n(b). z', '(a). x:\n$$\ny\n$$\n(b). z.'],
		['(a). x $$y$$ (b). z', '(a). x $$y$$ (b). z.'],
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
		// A label opens an item: text follows it, or it starts a line.
		['(a). see (b). (c). y.', '(a). see (b). (b). y.'],
		['(a). x.\n(a). \n(a). z.', '(a). x.\n(b). \n(c). z.'],
		['(a). x.\n$$\nf (c). \n$$\n(c). z.', '(a). x.\n$$\nf (c). \n$$\n(b). z.'],
		['(a). [[Proof (c). First part]]. (c). y.', '(a). [[Proof (c). First part]]. (b). y.'],
	])('are counted on from the first: %j becomes %j', (body, expected) => {
		expect(format(`${M}${body}\n</span>`)).toBe(`${M}${expected}\n</span>`);
	});

	it('keeps the marks of a callout', () => {
		expect(format(`> ${M}(a). x\n> (c). y</span>`)).toBe(`> ${M}(a). x.\n> (b). y.\n> </span>`);
		expect(format(`> ${M}(a). x\n> <br>\n> (c). y</span>`)).toBe(`> ${M}(a). x.\n> <br>\n> (b). y.\n> </span>`);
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
		`${M}(a). compare with (b)</span>`,
		`${M}(a). the same as (b) (c). z</span>`,
		`${M}(a). as in\n(b)\n(b). y</span>`,
		`\t${C}a\n</span> ${C}b</span>`,
		`${M}(c). $y$ (b). \n <br> </span>`,
		`- ${C}a <br>\n  <br> b</span>`,
	])('changes nothing more: %j', (text) => {
		const once = format(text);
		expect(once).not.toBe(text);
		expect(format(once)).toBe(once);
	});
});
