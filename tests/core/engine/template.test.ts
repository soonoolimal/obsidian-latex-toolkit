import { describe, expect, it } from 'vitest';
import { fillTemplate, parseTemplate, textBeforeContent } from '../../../src/core/engine/template';

describe('parseTemplate', () => {
	it('splits text and holes', () => {
		expect(parseTemplate('\\int$0\\,d${1:x}')).toEqual([
			'\\int',
			{ number: 0, placeholder: '' },
			'\\,d',
			{ number: 1, placeholder: 'x' },
		]);
	});

	it('leaves dollar signs alone that are not holes', () => {
		expect(parseTemplate('$$0$')).toEqual(['$', { number: 0, placeholder: '' }, '$']);
	});
});

describe('fillTemplate', () => {
	const fill = (source: string, content?: string): unknown => {
		const { text, stops } = fillTemplate(parseTemplate(source), content);
		return [text, ...stops.map(({ ranges, isExit }) => (isExit ? 'exit ' : '') + ranges.map((r) => `${r.from}-${r.to}`).join())];
	};

	it.each([
		['\\frac{$0}{$1}', undefined, ['\\frac{}{}', '6-6', '8-8', 'exit 9-9']],
		['\\frac{$0}{$1}', 'ab', ['\\frac{ab}{}', '6-8', '10-10', 'exit 11-11']],
		['\\sum_{${0:i}=${1:1}}$2', undefined, ['\\sum_{i=1}', '6-7', '8-9', '10-10']],
		['\\sum_{${0:i}=${1:1}}$2', 'n', ['\\sum_{n=1}', '6-7', '8-9', '10-10']],
		['a_{$1}$0($1)$2', 'J', ['a_{}J()', '4-5', '3-3,6-6', '7-7']],
	])('fills %s with %s', (source, content, expected) => {
		expect(fill(source, content)).toEqual(expected);
	});

	it('gives the text before hole 0', () => {
		expect(textBeforeContent(parseTemplate('a_{${1:x}}$0($1)'))).toBe('a_{x}');
	});
});
