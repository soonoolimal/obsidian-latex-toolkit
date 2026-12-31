import { describe, expect, it } from 'vitest';
import { applyChanges } from '../../../src/core/equations/number';
import { planNumbering } from '../../../src/core/equations/plan';
import { formatCaptions } from '../../../src/core/text/captions';
import { changeLines, withLineFeeds } from '../../../src/core/text/line-ends';

const CLASSES = { breaks: ['caption'], items: ['math-caption'] };

function number(text: string): string {
	const plan = planNumbering(text, { levels: 3, fromFirst: true });
	return 'changes' in plan ? applyChanges(text, plan.changes) : text;
}

function format(text: string): string {
	return applyChanges(text, formatCaptions(text, CLASSES).changes);
}

describe('withLineFeeds', () => {
	it('gives every line the line end of the editor', () => {
		expect(withLineFeeds('a\r\nb\nc\r\n')).toBe('a\nb\nc\n');
	});
});

describe('changeLines', () => {
	it('hands the text over with `\\n` and gives `\\r\\n` back', () => {
		const seen: string[] = [];
		const changed = changeLines('a\r\nb', (text) => {
			seen.push(text);
			return `${text}\nc`;
		});
		expect(seen).toEqual(['a\nb']);
		expect(changed).toBe('a\r\nb\r\nc');
	});

	it('leaves a text with `\\n` to the change', () => {
		expect(changeLines('a\nb', (text) => `${text}\nc`)).toBe('a\nb\nc');
	});

	it('gives the text back as it was when nothing changes', () => {
		const mixed = 'a\r\nb\nc';
		expect(changeLines(mixed, (text) => text)).toBe(mixed);
	});

	it.each([
		['$$\r\nx\r\n$$', '$$\r\nx\r\n\\tag{1}\r\n$$'],
		['> $$x \\tag{4}$$\r\n\r\nSee $\\ref{eq:4}$.', '> $$\r\n> x\r\n> \\tag{1}\r\n> $$\r\n\r\nSee $\\ref{eq:1}$.'],
		['$$\r\n\\begin{align*}\r\na \\tag{2} \\\\\r\nb\r\n\\end{align*}\r\n$$', '$$\r\n\\begin{align*}\r\na\r\n\\tag{1} \\\\\r\nb\r\n\\tag{2}\r\n\\end{align*}\r\n$$'],
	])('numbers the formulas of %j', (text, expected) => {
		expect(changeLines(text, number)).toBe(expected);
	});

	it.each([
		['<span class="caption">a</span>\r\n\r\n<span class="caption">b\r\n</span>', '<span class="caption">a\r\n</span>\r\n\r\n<span class="caption">b\r\n</span>'],
		['<span class="caption">a</span>\r\n<span class="math-caption">(1). x\r\n(1). y</span>', '<span class="caption">a\r\n</span>\r\n<span class="math-caption">(1). x.\r\n(2). y.\r\n</span>'],
	])('formats the captions of %j', (text, expected) => {
		const once = changeLines(text, format);
		expect(once).toBe(expected);
		expect(changeLines(once, format)).toBe(once);
	});
});
