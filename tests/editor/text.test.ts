import { history } from '@codemirror/commands';
import { EditorSelection, EditorState } from '@codemirror/state';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseSnippetFile } from '../../src/core/snippets/parse';
import { buildTextTable } from '../../src/core/snippets/text-table';
import { validateSnippets } from '../../src/core/snippets/validate';
import { session } from '../../src/editor/session';
import { typeInText } from '../../src/editor/text';
import { Typist } from './typing';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

/** Types into a note. `⇥` is Tab, `⌫` Backspace, `↶` Ctrl+Z. */
function type(keys: string, text = '‸', pause?: number): string {
	return new Typist(text, pause).type(keys).text;
}

describe('names in text', () => {
	it.each([
		['mk', '$‸$'],
		['mmk', '$$‸$$'],
		['dm', '$$\n‸\n$$'],
		['->', '→‸'],
		['<-', '←‸'],
		['=>', '⇒‸'],
		['<>', '⇔‸'],
		['a -> b', 'a → b‸'],
		['fnote1', '[^1‸]'],
		['h4', '<span class="h4">‸</span>'],
		['#### ', '<span class="h4">‸</span>'],
		['cbr', '<br>‸'],
		['callout', '> [!callout] ‸\n> \n> '],
		['css-math-caption', '<span class="math-caption">(«a»). \n</span>'],
	])('%s becomes %s', (keys, expected) => {
		expect(type(keys)).toBe(expected);
	});

	it('acts right after Hangul', () => {
		expect(type('mk', '값은‸')).toBe('값은$‸$');
	});

	it('leaves math names alone, and text names in formulas', () => {
		expect(type('alpha')).toBe('alpha‸');
		expect(type('mk', '$a‸$')).toBe('$amk‸$');
	});

	it.each([
		['admin', '‸', 'admin‸'],
		['dm', '값‸', '값dm‸'],
		['dm', '‸in', 'dm‸in'],
		['a dm', '‸', 'a $$\n‸\n$$'],
		['(dm', '‸', '($$\n‸\n$$'],
	])('takes dm only as a whole word: %s in %s', (keys, text, expected) => {
		expect(type(keys, text)).toBe(expected);
	});

	it('leaves longer signs alone', () => {
		expect(type('-->')).toBe('-->‸');
		expect(type('==>')).toBe('==>‸');
		expect(type('##### ')).toBe('##### ‸');
	});

	it('leaves code alone', () => {
		expect(type('->', 'see `a‸`')).toBe('see `a->‸`');
		expect(type('->', '`a`‸')).toBe('`a`→‸');
		expect(type('->mk', '```js\na‸\n```')).toBe('```js\na->mk‸\n```');
		expect(type('->', '```js\n```\n‸')).toBe('```js\n```\n→‸');
	});
});

describe('formulas opened in text', () => {
	it.each([
		['mkalpha', '$\\alpha‸$'],
		['mkalpha⇥.', '$\\alpha$.‸'],
		['mkfracx⇥y⇥⇥.', '$\\frac{x}{y}$.‸'],
		['mkexists', '$\\exists‸$'],
		['mkxii⇥ mky', '$x_{i}$ $y‸$'],
		['dmalpha', '$$\n\\alpha‸\n$$'],
		['dmalpha⇥.', '$$\n\\alpha\n$$\n.‸'],
		['dmfraca⇥b⇥⇥c', '$$\n\\frac{a}{b}\n$$\nc‸'],
		['mmksum', '$$\\sum‸$$'],
	])('%s becomes %s', (keys, expected) => {
		expect(type(keys)).toBe(expected);
	});

	it.each([
		['Eq. 1⇥,', '$\\ref{eq:1}$,‸'],
		['eq. alpha-xii', '$\\ref{eq:alpha-xii‸}$'],
	])('references: %s becomes %s', (keys, expected) => {
		expect(type(keys)).toBe(expected);
	});

	it('opens a formula at every cursor', () => {
		const typist = new Typist('a ‸\n\nb ');
		typist.apply({ selection: EditorSelection.create([EditorSelection.cursor(2), EditorSelection.cursor(6)]) });
		expect(typist.type('mk|x').text).toBe('a $\\mid x‸$\n\nb $\\mid x‸$');
	});

	it('types the letter at a cursor that has no name before it', () => {
		const typist = new Typist('m and n');
		typist.apply({ selection: EditorSelection.create([EditorSelection.cursor(1), EditorSelection.cursor(7)]) });
		expect(typist.type('k').text).toBe('$‸$ and nk‸');
	});

	it('leaves the parentheses together with a reference', () => {
		expect(type('Eq. ', '(‸)')).toBe('($\\ref{eq:‸}$)');
		expect(type('Eq. 1⇥,', '(‸)')).toBe('($\\ref{eq:1}$),‸');
		expect(type('mkx⇥,', '(‸)')).toBe('($x$,‸)');
	});
});

describe('templates of several lines', () => {
	it.each([
		['> dm', '> $$\n> ‸\n> $$'],
		['>dm', '>$$\n>‸\n>$$'],
		['- dm', '- $$\n  ‸\n  $$'],
		['\t- dm', '\t- $$\n\t  ‸\n\t  $$'],
		['12. dm', '12. $$\n    ‸\n    $$'],
		['> - dm', '> - $$\n>   ‸\n>   $$'],
		['- a dm', '- a $$\n  ‸\n  $$'],
		['  dm', '  $$\n  ‸\n  $$'],
		['> callout', '> > [!callout] ‸\n> > \n> > '],
	])('continue the callout or the list item: %s', (line, expected) => {
		const [, start = '', name = ''] = /^(.*?)([A-Za-z]+)$/.exec(line) ?? [];
		expect(type(name, `${start}‸`)).toBe(expected);
	});
});

describe('Backspace and undo', () => {
	it.each([
		['mk⌫', 'm‸'],
		['mk⌫k', '$‸$'],
		['mmk⌫', 'mm‸'],
		['dm⌫⌫', '‸'],
		['->⌫', '-‸'],
		['a mk⌫', 'a m‸'],
		['Eq. ⌫', 'Eq.‸'],
		['mkx⌫', '$‸$'],
	])('Backspace takes back the last typed letter: %s', (keys, expected) => {
		expect(type(keys)).toBe(expected);
	});

	it.each([1000, 10])('undo gives back the name, with %i ms between the keys', (pause) => {
		expect(type('mk↶', '‸', pause)).toBe('mk‸');
		expect(type('a ->↶', '‸', pause)).toBe('a ->‸');
		expect(type('a ->↶x', '‸', pause)).toBe('a ->x‸');
		expect(type('mkx⇥↶', '‸', pause)).toBe('$‸$');
		expect(type('mkx⇥↶↶', '‸', pause)).toBe('mk‸');
	});

	it('ends with a move of the cursor', () => {
		expect(type('->←→⌫')).toBe('‸');
	});
});

describe('names that go on', () => {
	const entries = parseSnippetFile("export default { text: { aliases: { '<-': '←', '<->': '↔', '->': '→' } } };");
	const table = buildTextTable(validateSnippets(entries).data);

	it('replaces the shorter name by the longer one', () => {
		let state = EditorState.create({ doc: 'a <', selection: { anchor: 3 }, extensions: [session, history()] });
		const texts: string[] = [];
		for (const char of '->') {
			const { from, to } = state.selection.main;
			for (const { state: next } of typeInText(state, from, to, char, table) ?? []) {
				state = next;
				texts.push(state.doc.toString());
			}
		}
		expect(texts).toEqual(['a <-', 'a ←', 'a <->', 'a ↔']);
	});
});

describe('holes', () => {
	it('come before those of the template around them', () => {
		expect(type('callouta⇥dmx⇥b')).toBe('> [!callout] a\n> \n> $$\n> x\n> $$\n> b‸');
		expect(type('callouta mkx⇥b⇥c')).toBe('> [!callout] a $x$b\n> \n> c‸');
	});
});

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
