import { describe, expect, it } from 'vitest';
import {
	checkBlockSize,
	checkEnvironments,
	checkListSize,
	checkLabelSize,
	checkLeadingSymbols,
	checkNoteWords,
	checkPaletteColor,
	checkRowGapSize,
	colorsOf,
	defaultColorOf,
	DEFAULT_SETTINGS,
	labelSizesOf,
	readSettings,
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
			numberByHeadings: false,
			citationColor: 'green',
			otherColor: 'blue',
			missingColor: '#ff0000',
			flashColor: 'orange',
			listWidth: '600',
			listHeight: '400',
			itemLabel: false,
			itemPeriod: false,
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

	it('reads the environments from text only', () => {
		expect(readSettings({ rowGapEnvironments: ['split'] }).rowGapEnvironments).toBe('align gather cases');
	});

	it('leaves a colour to Obsidian unless one is named', () => {
		expect(readSettings({ citationColor: ' teal ', missingColor: 3 })).toMatchObject({ citationColor: 'teal', missingColor: '' });
	});

	it('gives block formulas their default size unless a number is saved', () => {
		expect(readSettings({})).toMatchObject({ blockSize: '1.1', blockScroll: true });
		expect(readSettings({ blockSize: ' 1.2 ', blockScroll: false })).toMatchObject({ blockSize: '1.2', blockScroll: false });
		for (const blockSize of ['', '1.1em', 1.1]) expect(readSettings({ blockSize }).blockSize).toBe('1.1');
	});

	it('leaves the size of the list to Obsidian unless it is a number of pixels', () => {
		expect(readSettings({ listWidth: ' 600 ', listHeight: '40em' })).toMatchObject({ listWidth: '600', listHeight: '' });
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
		expect(checkEnvironments('')).toContain('spaces');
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
