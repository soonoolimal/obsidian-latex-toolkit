import { describe, expect, it } from 'vitest';
import { ENVIRONMENTS, readEnvironments } from '../../src/core/display/row-gap';
import {
	checkBlockSize,
	checkEnvironments,
	checkListSize,
	checkLabelSize,
	checkLeadingSymbols,
	checkNoteWords,
	checkPaletteColor,
	checkRowGapSize,
	colorOf,
	colorsOf,
	defaultColorOf,
	DEFAULT_SETTINGS,
	labelSizesOf,
	NOTE_WORDS,
	readSettings,
	readWords,
} from '../../src/core/settings';

describe('readSettings', () => {
	it.each([null, undefined, {}, 'x', []])('uses the defaults for %j', (data) => {
		expect(readSettings(data)).toEqual(DEFAULT_SETTINGS);
	});

	it('keeps what was saved', () => {
		const saved = {
			rowGap: false,
			rowGapSize: '6pt',
			rowGapEnvironments: 'split',
			labelSizes: [{ command: 'underbrace', size: 'small' }],
			palette: [{ name: 'teal', color: '#008080' }],
			casesComma: false,
			blockSize: '1.25',
			blockScroll: false,
			annotationPrefix: false,
			noteWords: 'where since',
			leadingSymbols: '\\Leftarrow',
			custom: false,
			customOff: ['h4'],
			headingLevels: '1',
			firstHeadingNumber: false,
			citationColor: 'green',
			otherColor: 'blue',
			missingColor: '#ff0000',
			flashColor: 'orange',
			listWidth: '600',
			listHeight: '400',
			quoteResult: false,
			statusBar: true,
		};
		expect(readSettings(JSON.parse(JSON.stringify(saved)))).toEqual(saved);
		expect(readSettings({ labelSizes: [] }).labelSizes).toEqual([]);
	});

	it('replaces what cannot be right', () => {
		const settings = readSettings({ rowGap: 'yes', rowGapSize: '5', labelSizes: [{ command: 'a' }, { command: 'b', size: 'huge' }] });
		expect(settings.rowGap).toBe(true);
		expect(settings.rowGapSize).toBe('0.5em');
		expect(settings.labelSizes).toEqual([{ command: 'b', size: 'huge' }]);
	});

	it.each([0, 3, '4', '03', ' 3', '', 'three', true, null, ['3']])('counts three levels of headings for the saved %j', (headingLevels) => {
		expect(readSettings({ headingLevels }).headingLevels).toBe('3');
	});

	it('does not read what a setting was called before', () => {
		expect(readSettings({ numberByHeadings: false })).toEqual(DEFAULT_SETTINGS);
	});

	it('reads the environments from text only', () => {
		expect(readSettings({ rowGapEnvironments: ['split'] }).rowGapEnvironments).toBe('align gather cases');
	});

	it('gives its default to a text that the settings screen refuses', () => {
		const wrong = { rowGapSize: '0.5', rowGapEnvironments: 'align aline', noteWords: 'where a x{y', leadingSymbols: '\\Rightarrow =>', blockSize: '1.1em', listWidth: 'wide', listHeight: '40em' };
		const { rowGapSize, rowGapEnvironments, noteWords, leadingSymbols, blockSize, listWidth, listHeight } = DEFAULT_SETTINGS;
		expect(readSettings(wrong)).toMatchObject({ rowGapSize, rowGapEnvironments, noteWords, leadingSymbols, blockSize, listWidth, listHeight });
		// A list of which nothing is chosen.
		const none = { rowGapEnvironments: '', noteWords: '', leadingSymbols: '' };
		expect(readSettings(none)).toMatchObject(none);
	});

	it('keeps a text that the settings screen takes', () => {
		const right = { rowGapSize: ' 6pt ', rowGapEnvironments: 'align, gather*', noteWords: ' since  w.r.t. ', leadingSymbols: '\\to', listHeight: '' };
		expect(readSettings(right)).toMatchObject({ rowGapSize: '6pt', rowGapEnvironments: 'align, gather*', noteWords: 'since  w.r.t.', leadingSymbols: '\\to', listHeight: '' });
	});

	it('leaves a colour to Obsidian unless one is named', () => {
		expect(readSettings({ citationColor: ' teal ', missingColor: 3 })).toMatchObject({ citationColor: 'teal', missingColor: '' });
	});

	it('gives block formulas their default size unless a number is saved', () => {
		expect(readSettings({})).toMatchObject({ blockSize: '1.1', blockScroll: true });
		expect(readSettings({ blockSize: ' 1.2 ', blockScroll: false })).toMatchObject({ blockSize: '1.2', blockScroll: false });
		for (const blockSize of ['', '1.1em', 1.1]) expect(readSettings({ blockSize }).blockSize).toBe('1.1');
	});

	it('reads a size of the list as a number of pixels, or as nothing where Obsidian sets it', () => {
		expect(readSettings({ listWidth: ' 600 ', listHeight: ' 300 ' })).toMatchObject({ listWidth: '600', listHeight: '300' });
		expect(readSettings({ listWidth: 600 }).listWidth).toBe('');
		expect(readSettings({}).listHeight).toBe('400');
		expect(readSettings({ listHeight: '' }).listHeight).toBe('');
	});

	it('reads the names that are turned off', () => {
		expect(readSettings({ customOff: ['h4', 1] }).customOff).toEqual(['h4']);
		expect(readSettings({ customOff: 'h4' }).customOff).toEqual([]);
	});

	it('does not hand out the defaults themselves', () => {
		const { labelSizes, palette } = readSettings(null);
		labelSizes.pop();
		palette.pop();
		expect(DEFAULT_SETTINGS.labelSizes).toHaveLength(4);
		expect(DEFAULT_SETTINGS.palette).toHaveLength(6);
	});
});

describe('checks', () => {
	it('explains what is wrong', () => {
		expect(checkRowGapSize('0.5em')).toBeNull();
		expect(checkRowGapSize('0.5')).toContain('Not a length');
	});

	it('takes a number for the size of block formulas', () => {
		expect(checkBlockSize('1.1')).toBeNull();
		expect(checkBlockSize('1')).toBeNull();
		expect(checkBlockSize('')).toContain('number such as 1.1');
		expect(checkBlockSize('1.1em')).toContain('number such as 1.1');
		expect(checkBlockSize('0')).toContain('number such as 1.1');
	});

	it('takes a number of pixels or nothing for a size of the list', () => {
		expect(checkListSize('600')).toBeNull();
		expect(checkListSize(' 600 ')).toBeNull();
		expect(checkListSize('')).toBeNull();
		expect(checkListSize('600px')).toContain('number of pixels');
		expect(checkListSize('0')).toContain('number of pixels');
		expect(checkListSize('-5')).toContain('number of pixels');
	});

	it('finds what is wrong with the environments', () => {
		expect(checkEnvironments('align* \\gather Bmatrix')).toBeNull();
		expect(checkEnvironments('align aline dcases')).toBe('Not supported: aline, dcases.');
		expect(checkEnvironments('align, gather')).toBeNull();
		expect(checkEnvironments('align; gather')).toContain('spaces');
		expect(checkEnvironments('')).toBeNull();
	});

	it('finds what is wrong with the words for notes', () => {
		const check = (list: string): string | null => checkNoteWords(list, (word) => word === 'in');
		expect(check(DEFAULT_SETTINGS.noteWords)).toBeNull();
		expect(check('  since  if ')).toBeNull();
		expect(check('')).toBeNull();
		expect(check('where, if')).toContain('not commas');
		expect(check('where,if')).toContain('not commas');
		expect(check('where a')).toContain('a cannot be used');
		expect(check('\\text{if}')).toContain('cannot be used');
		expect(check('where in')).toBe('in is a name in snippets.js already.');
	});

	it('offers words for notes that can be used, a word next to its like, the default ones in their order', () => {
		expect(NOTE_WORDS).toEqual(['where', 'if', 'otherwise', 'when', 'for', 'with', 's.t.', 'and', 'or', 'i.e.,', 'e.g.,']);
		expect(checkNoteWords(NOTE_WORDS.join(' '), () => false)).toBeNull();
		// The settings screen shows and saves chosen items in the order of the list: the defaults are in it already.
		const defaults = readWords(DEFAULT_SETTINGS.noteWords);
		expect(NOTE_WORDS.filter((word) => defaults.includes(word))).toEqual(defaults);
	});

	it('offers the environments, one next to its like, the default ones in their order', () => {
		expect(ENVIRONMENTS).toEqual([
			...['align', 'aligned', 'alignat', 'alignedat', 'flalign', 'gather', 'gathered', 'multline', 'split', 'eqnarray'],
			...['cases', 'matrix', 'pmatrix', 'bmatrix', 'Bmatrix', 'vmatrix', 'Vmatrix', 'smallmatrix', 'array'],
		]);
		const defaults = [...readEnvironments(DEFAULT_SETTINGS.rowGapEnvironments)];
		expect(ENVIRONMENTS.filter((name) => defaults.includes(name))).toEqual(defaults);
	});

	it('finds what is wrong with the leading symbols', () => {
		expect(checkLeadingSymbols(DEFAULT_SETTINGS.leadingSymbols)).toBeNull();
		expect(checkLeadingSymbols('  \\Leftarrow   \\to ')).toBeNull();
		expect(checkLeadingSymbols('')).toBeNull();
		expect(checkLeadingSymbols('\\Rightarrow, \\therefore')).toContain('\\Rightarrow, is not a command');
		expect(checkLeadingSymbols('=>')).toContain('=> is not a command');
		expect(checkLeadingSymbols('\\Rightarrow\\therefore')).toContain('is not a command');
	});

	it('finds what is wrong with a label size', () => {
		const check = (...commands: string[]): (string | null)[] => {
			const list = commands.map((command) => ({ command, size: 'large' }) as const);
			return list.map((_, index) => checkLabelSize(list, index));
		};
		expect(check('underbrace', '', '')).toEqual([null, null, null]);
		expect(check('overset', 'overset')).toEqual(Array(2).fill(expect.stringContaining('overset is not supported')));
		expect(check('underbrace', 'xmapsto', 'underbrace')).toEqual([null, null, expect.stringContaining('underbrace is in the list already')]);
	});

	it('finds what is wrong with a colour', () => {
		const check = (...palette: [string, string][]): (string | null)[] => {
			const list = palette.map(([name, color]) => ({ name, color }));
			return list.map((_, index) => checkPaletteColor(list, index));
		};
		expect(check(['my-red2', '#1e90ff'], ['', ''], ['', ''])).toEqual([null, null, null]);
		expect(check(['my red', 'red'], ['red', 'rgb(1, 2, 3)'])).toEqual([expect.stringContaining('letters'), expect.stringContaining('hex')]);
		expect(check(['red', 'crimson'], ['red', 'tomato'])).toEqual([null, expect.stringContaining('red is in the list already')]);
	});

	it('uses the first of two entries with the same name', () => {
		const sizes = labelSizesOf([
			{ command: 'underbrace', size: 'large' },
			{ command: 'underbrace', size: 'tiny' },
		]);
		expect([...sizes]).toEqual([['underbrace', 'large']]);
		const palette = [
			{ name: 'red', color: 'crimson' },
			{ name: 'red', color: 'tomato' },
		];
		expect([...colorsOf(palette)]).toEqual([['red', 'crimson']]);
	});

	it('leaves out colours that are not complete', () => {
		const palette = [
			{ name: 'red', color: 'crimson' },
			{ name: '', color: 'blue' },
			{ name: 'teal', color: '' },
			{ name: 'a b', color: 'blue' },
		];
		expect([...colorsOf(palette)]).toEqual([['red', 'crimson']]);
	});

	it('reads the colour that a setting names', () => {
		const palette = new Map([['green', 'limegreen']]);
		const isKnown = (color: string): boolean => color !== 'limgreen';
		expect(colorOf('green', palette, isKnown)).toBe('limegreen');
		expect(colorOf('teal', palette, isKnown)).toBe('teal');
		expect(colorOf('limgreen', palette, isKnown)).toBe('');
		expect(colorOf('', palette, isKnown)).toBe('');
		expect(colorOf('green', new Map([['green', 'limgreen']]), isKnown)).toBe('');
	});

	it.each(['#1e90ff', 'rgb(1, 2, 3)', 'rgb(0 0 0 / 50%)', 'hsl(120deg 50% 50%)', 'oklch(60% 0.2 30)', 'var(--my-color)', 'color-mix(in srgb, red 40%, blue)', 'light-dark(red, blue)', 'currentColor'])(
		'takes the colour %s as it is written',
		(color) => {
			expect(colorOf(color, new Map(), () => true)).toBe(color);
		},
	);

	// The browser takes some of these for colours, and in a style rule each would take the rules behind it along.
	it.each(['rgb(1, 2, 3', 'var(--x', 'red /*', '/* red', '"red', "'red", 'red\\', 'url(x', '[red', 'red;', 'red}', 'a{b', 'rgb(1))(', 'red !important', 'a\nb', 'a\tb'])(
		'takes %s for no colour',
		(color) => {
			expect(colorOf(color, new Map(), () => true)).toBe('');
		},
	);

	it('keeps the default colour of a default name whose colour is empty', () => {
		const palette = [
			{ name: 'green', color: '' },
			{ name: 'red', color: 'tomato' },
			{ name: 'teal', color: '' },
		];
		expect([...colorsOf(palette)]).toEqual([
			['red', 'tomato'],
			['green', 'limegreen'],
		]);
		expect(defaultColorOf('green')).toBe('limegreen');
		expect(defaultColorOf('teal')).toBe('');
	});
});
