import { describe, expect, it } from 'vitest';
import { fillSelection, isPerLine } from '../../../src/core/engine/selection';
import { parseTemplate } from '../../../src/core/engine/template';

const fill = (template: string, selected: string): unknown[] => fillSelection(parseTemplate(template), selected);

describe('fillSelection', () => {
	it('puts the selection between the holes', () => {
		expect(fill('\\cancel{${VISUAL}}$0', 'a')).toEqual(['\\cancel{a}', { number: 0, placeholder: '' }]);
	});

	it('takes dollar signs in the selection as they are', () => {
		expect(fill('<b>${VISUAL}</b>', "$0 $& $'")).toEqual(["<b>$0 $& $'</b>"]);
		expect(fill('> ${EACH_LINE}', '$1\n$&')).toEqual(['> $1\n> $&']);
	});

	it('repeats the line of the template for each selected line', () => {
		expect(fill('> [!note]\n> ${EACH_LINE}\n', 'a\nb')).toEqual(['> [!note]\n> a\n> b\n']);
		expect(isPerLine(parseTemplate('> ${EACH_LINE}'))).toBe(true);
		expect(isPerLine(parseTemplate('${VISUAL}'))).toBe(false);
	});
});
