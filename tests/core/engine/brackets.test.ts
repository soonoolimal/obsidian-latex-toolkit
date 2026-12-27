import { describe, expect, it } from 'vitest';
import { enlargeBrackets, fixBrackets, type FixedSize, type Replacement } from '../../../src/core/engine/brackets';

function apply(source: string, replacements: Replacement[]): string {
	let text = source;
	for (const { from, to, insert } of [...replacements].sort((a, b) => b.from - a.from)) {
		text = text.slice(0, from) + insert + text.slice(to);
	}
	return text;
}

/** `«»` marks what is typed. */
function split(text: string): { source: string; range: { from: number; to: number } } {
	const [before = '', inside = '', after = ''] = text.split(/[«»]/);
	return { source: before + inside + after, range: { from: before.length, to: before.length + inside.length } };
}

describe('enlargeBrackets', () => {
	const enlarge = (text: string): string => {
		const { source, range } = split(text);
		return apply(source, enlargeBrackets(source, [range]));
	};

	it.each([
		['f(«\\frac»)', 'f\\left(\\frac\\right)'],
		['\\mathbb{E}[x_{«\\sum»}]', '\\mathbb{E}\\left[x_{\\sum}\\right]'],
		['(\\{«\\iint»\\})', '\\left(\\left\\{\\iint\\right\\}\\right)'],
		['p(x\\mid y,«\\dfrac»)', 'p\\left(x\\;\\middle|\\;y,\\dfrac\\right)'],
		['\\left(x\\mid«\\prod»\\right)', '\\left(x\\;\\middle|\\;\\prod\\right)'],
		['\\left(\\frac{a}{b}«\\mid»\\right)', '\\left(\\frac{a}{b}\\;\\middle|\\;\\right)'],
		['\\langle a«\\int»\\rangle', '\\left\\langle a\\int\\right\\rangle'],
	])('%s becomes %s', (text, expected) => {
		expect(enlarge(text)).toBe(expected);
	});

	it.each([
		'(a)«\\frac»',
		'(\\frac{a}{b}+«x»)',
		'(\\frac{a}{b}«\\mid»)',
		'\\left(x«\\mid»\\right)',
		'\\big(«\\frac»\\big)',
		'(«\\frac»&)',
		'(«\\frac»',
		'\\sqrt[«\\frac»]{x}',
		'\\text{(«\\frac»)}',
		'(«\\fracx»)',
	])('leaves %s alone', (text) => {
		expect(enlarge(text)).toBe(split(text).source);
	});

	it('leaves bars alone that belong to something inside', () => {
		expect(enlarge('(x_{a\\mid b}(c\\mid d)«\\sum»)')).toBe('\\left(x_{a\\mid b}(c\\mid d)\\sum\\right)');
	});
});

describe('fixBrackets', () => {
	const fix = (text: string, size: FixedSize | null, seen: string[] = []): string => {
		const { source, range } = split(text);
		const measure = (formula: string): FixedSize | null => {
			seen.push(formula);
			return size;
		};
		return apply(source, fixBrackets(source, range, measure));
	};

	it.each<[string, FixedSize, string]>([
		['\\left(«\\int x»\\right)', '\\bigg', '\\bigg(\\int x\\bigg)'],
		['\\left[«a»\\;\\middle|\\;b\\right]', '\\Big', '\\Big[a\\Bigm|b\\Big]'],
		['\\left[«a»\\;\\middle|\\;b\\right]', '', '[a\\mid b]'],
		['\\left[«a»\\;\\middle\\|\\;b\\right]', '', '[a\\;\\|\\;b]'],
		['\\left.«a»\\right|_{x}', '\\big', '\\big.a\\big|_{x}'],
		['\\left.«a»\\right|_{x}', '', 'a|_{x}'],
		['\\alpha\\left.«a»\\right|', '', '\\alpha a|'],
		['\\left[\\left(«a»\\right)b\\right]', '\\bigg', '\\bigg[\\bigg(a\\bigg)b\\bigg]'],
		['\\left(\\frac{«a»}{b}\\right)', '\\Big', '\\Big(\\frac{a}{b}\\Big)'],
	])('%s in size %j becomes %s', (text, size, expected) => {
		expect(fix(text, size)).toBe(expected);
	});

	it('leaves brackets alone that are not around the brace', () => {
		expect(fix('«\\left(a\\right)»', '\\big')).toBe('\\left(a\\right)');
		expect(fix('\\left(a\\right)«b»(c)', '\\big')).toBe('\\left(a\\right)b(c)');
		expect(fix('\\left(«a»\\right)', null)).toBe('\\left(a\\right)');
	});

	it('measures without the braces that are there already', () => {
		const seen: string[] = [];
		fix('\\left(\\underbrace{\\overbrace{x}^{n}}_{1}+«y»\\right)', '', seen);
		expect(seen).toEqual(['\\left({{x}}+y\\right)']);
	});
});
