import { describe, expect, it } from 'vitest';
import {
	checkColor,
	checkColorName,
	checkEnvironments,
	checkLabelCommand,
	checkRowGapSize,
	colorsOf,
	DEFAULT_SETTINGS,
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
			annotationPrefix: false,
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
		expect(checkEnvironments('align*, gather')).toBeNull();
		expect(checkEnvironments('align; gather')).toContain('commas');
		expect(checkEnvironments('')).toContain('commas');
		expect(checkLabelCommand('underbrace')).toBeNull();
		expect(checkLabelCommand('overset')).toContain('overset is not supported');
		expect(checkLabelCommand('')).toBeNull();
		expect(checkColorName('my-red2')).toBeNull();
		expect(checkColorName('my red')).toContain('letters');
		expect(checkColor('#1e90ff')).toBeNull();
		expect(checkColor('rgb(1, 2, 3)')).toContain('hex');
	});

	it('leaves out colours that are not complete', () => {
		const palette = [
			{ name: 'red', color: 'crimson' },
			{ name: '', color: 'blue' },
			{ name: 'green', color: '' },
			{ name: 'a b', color: 'blue' },
		];
		expect([...colorsOf(palette)]).toEqual([['red', 'crimson']]);
	});
});
