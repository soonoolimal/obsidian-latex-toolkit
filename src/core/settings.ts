/** The settings of the plugin, as they stand in data.json (docs/features.md 9). */
import { isSize } from './display/block';
import { hasLabel, SIZES, type Size } from './display/label-size';
import { isColor, isColorName, type PaletteColor } from './display/palette';
import { ENVIRONMENTS, readEnvironments } from './display/row-gap';
import { isLength } from './tex/tokens';

export interface LabelSize {
	/** Without the backslash, such as `underbrace`. */
	command: string;
	size: Size;
}

/** How many levels of headings stand in the number of an equation. They are the keys of a list on the settings screen. */
export const HEADING_LEVELS = ['0', '1', '2', '3'] as const;
export type HeadingLevels = (typeof HEADING_LEVELS)[number];

export interface Settings {
	rowGap: boolean;
	/** A length such as `0.5em`. */
	rowGapSize: string;
	/** Names with spaces between them. Commas were the rule before and still work. */
	rowGapEnvironments: string;
	labelSizes: LabelSize[];
	palette: PaletteColor[];
	/** How large block formulas are next to the text, such as `1.1`. `1` is the size of the text. */
	blockSize: string;
	/** Whether a block formula that is wider than the text is scrolled inside itself. */
	blockScroll: boolean;
	/** Whether Shift+Enter puts a comma behind a row of `cases`. */
	casesComma: boolean;
	/** Whether `where`, `if` and the like get `&&` or `\qquad` in front. */
	annotationPrefix: boolean;
	/** Words with spaces between them, because some of them contain a comma. */
	noteWords: string;
	/** Commands with spaces between them, such as `\Leftrightarrow`. Each stands before the column at the start of a row. */
	leadingSymbols: string;
	/** Whether the names in the group `custom` and their styles in custom.css are used. */
	custom: boolean;
	/** The names of that group that are turned off one by one. New names are on. */
	customOff: string[];
	/** With `2`, the number of an equation starts with those of two headings around it, as in `1.2.3`. With `0` it is the count alone. */
	headingLevels: HeadingLevels;
	/** Whether the headings count from the number that the first one starts with, as in `# 0. Basics`. */
	firstHeadingNumber: boolean;
	/** The colour of a citation such as `Eq. 1.1`: a name of the palette or a CSS colour. Empty for Obsidian's accent colour. */
	citationColor: string;
	/** The colour of the numbers of another note in a citation. Empty for the default. */
	otherColor: string;
	/** The colour of the `???` of a citation without a formula. Empty for Obsidian's colour of errors. */
	missingColor: string;
	/** The colour in which a formula lights up after a jump to it. Empty for the default. */
	flashColor: string;
	/** The width in pixels of the list that completes a number. Empty for a list as wide as its formulas. */
	listWidth: string;
	/** The largest height of that list in pixels. Empty for the height that Obsidian gives it. */
	listHeight: string;
	/** Whether a quote shows the drawn formula below its source. */
	quoteResult: boolean;
	statusBar: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
	rowGap: true,
	rowGapSize: '0.5em',
	rowGapEnvironments: 'align gather cases',
	labelSizes: ['underbrace', 'overbrace', 'xrightarrow', 'xleftarrow'].map((command) => ({ command, size: 'large' })),
	palette: [
		{ name: 'red', color: 'crimson' },
		{ name: 'orange', color: 'orange' },
		{ name: 'green', color: 'limegreen' },
		{ name: 'blue', color: 'dodgerblue' },
		{ name: 'purple', color: 'mediumorchid' },
		{ name: 'gray', color: 'gray' },
	],
	blockSize: '1.1',
	blockScroll: true,
	casesComma: true,
	annotationPrefix: true,
	noteWords: 'where if s.t. i.e.,',
	leadingSymbols: '\\Leftrightarrow \\Rightarrow \\because \\therefore',
	custom: true,
	customOff: [],
	headingLevels: '3',
	firstHeadingNumber: true,
	citationColor: '',
	otherColor: '',
	missingColor: '',
	flashColor: '',
	listWidth: '',
	listHeight: '400',
	quoteResult: true,
	statusBar: false,
};

/**
 * The words that the settings screen offers for notes, in the order of their checkboxes: a word
 * next to its like. Other words can be added there.
 */
export const NOTE_WORDS = ['where', 'if', 'otherwise', 'when', 'for', 'with', 's.t.', 'and', 'or', 'i.e.,', 'e.g.,'];

/** The settings of one kind, such as all switches. */
type KeyOf<Kind> = { [Key in keyof Settings]: Settings[Key] extends Kind ? Key : never }[keyof Settings];

/**
 * Reads data.json. What is missing or of the wrong kind gets its default, and so does a text that
 * the settings screen refuses: only what can be typed there is ever in effect.
 */
export function readSettings(data: unknown): Settings {
	const saved = isRecord(data) ? data : {};
	const flag = (key: KeyOf<boolean>): boolean => {
		const value = saved[key];
		return typeof value === 'boolean' ? value : DEFAULT_SETTINGS[key];
	};
	const text = (key: KeyOf<string>, check: (value: string) => string | null): string => {
		const value = saved[key];
		return typeof value === 'string' && check(value.trim()) === null ? value.trim() : DEFAULT_SETTINGS[key];
	};
	/** A colour is kept as it was typed. The screen tells what is wrong with it, and `colorOf` leaves it out. */
	const color = (key: KeyOf<string>): string => {
		const value = saved[key];
		return typeof value === 'string' ? value.trim() : DEFAULT_SETTINGS[key];
	};
	const { labelSizes, palette, customOff, headingLevels } = saved;
	return {
		rowGap: flag('rowGap'),
		rowGapSize: text('rowGapSize', checkRowGapSize),
		rowGapEnvironments: text('rowGapEnvironments', checkEnvironments),
		labelSizes: (Array.isArray(labelSizes) ? labelSizes.filter(isLabelSize) : DEFAULT_SETTINGS.labelSizes).map(
			({ command, size }) => ({ command, size }),
		),
		palette: (Array.isArray(palette) ? palette.filter(isPaletteColor) : DEFAULT_SETTINGS.palette).map(
			({ name, color: value }) => ({ name, color: value }),
		),
		blockSize: text('blockSize', checkBlockSize),
		blockScroll: flag('blockScroll'),
		casesComma: flag('casesComma'),
		annotationPrefix: flag('annotationPrefix'),
		// Whether snippets.js has a name like a word is not known yet. Its name goes first then.
		noteWords: text('noteWords', (words) => checkNoteWords(words, () => false)),
		leadingSymbols: text('leadingSymbols', checkLeadingSymbols),
		custom: flag('custom'),
		customOff: Array.isArray(customOff) ? customOff.filter((name) => typeof name === 'string') : [],
		headingLevels: isHeadingLevels(headingLevels) ? headingLevels : DEFAULT_SETTINGS.headingLevels,
		firstHeadingNumber: flag('firstHeadingNumber'),
		citationColor: color('citationColor'),
		otherColor: color('otherColor'),
		missingColor: color('missingColor'),
		flashColor: color('flashColor'),
		listWidth: text('listWidth', checkListSize),
		listHeight: text('listHeight', checkListSize),
		quoteResult: flag('quoteResult'),
		statusBar: flag('statusBar'),
	};
}

/** What is wrong with a gap, or `null`. */
export function checkRowGapSize(size: string): string | null {
	return isLength(size) ? null : 'Not a length. Write a number and a unit, such as 0.5em or 6pt.';
}

/** What is wrong with a size of block formulas, or `null`. */
export function checkBlockSize(size: string): string | null {
	return isSize(size) ? null : 'Write a number such as 1.1.';
}

/** What is wrong with a size of the list that completes a number, or `null`. */
export function checkListSize(size: string): string | null {
	return /^(?:[1-9]\d{0,4})?$/.test(size.trim()) ? null : 'Write a number of pixels, such as 600.';
}

/** What is wrong with a list of environments, or `null`. It may be empty. */
export function checkEnvironments(list: string): string | null {
	if (!/^[A-Za-z*,\s\\]*$/.test(list)) return 'Write names with spaces between them, such as align gather.';
	const unknown = [...readEnvironments(list)].filter((name) => !ENVIRONMENTS.includes(name));
	return unknown.length === 0 ? null : `Not supported: ${unknown.join(', ')}.`;
}

export function readWords(list: string): string[] {
	return list.split(/\s+/).filter((word) => word !== '');
}

/**
 * What is wrong with the words for notes, or `null`.
 *
 * @param isTaken Whether snippets.js has a name for formulas like this.
 */
export function checkNoteWords(list: string, isTaken: (word: string) => boolean): string | null {
	const words = readWords(list);
	// `i.e.,` is one of the words.
	if (words.some((word) => /[^.],/.test(word))) return 'Write spaces between the words, not commas.';
	const wrong = words.find((word) => word.length < 2 || /[\\{}$&]/.test(word));
	if (wrong !== undefined) return `${wrong} cannot be used. A word has two letters or more, and no LaTeX.`;
	const taken = words.find(isTaken);
	return taken === undefined ? null : `${taken} is a name in snippets.js already.`;
}

/** What is wrong with the leading symbols, or `null`. */
export function checkLeadingSymbols(list: string): string | null {
	const wrong = readWords(list).find((command) => !/^\\[A-Za-z]+$/.test(command));
	return wrong === undefined ? null : `${wrong} is not a command. Write commands such as \\Rightarrow, with spaces between them.`;
}

/** What is wrong with an entry of the label sizes, or `null`. Its command may still be empty. */
export function checkLabelSize(list: LabelSize[], index: number): string | null {
	const commands = list.map(({ command }) => command);
	const command = commands[index] ?? '';
	if (command === '') return null;
	if (!hasLabel(command)) return `${command} is not supported. Write underbrace, overbrace, or an arrow such as xrightarrow.`;
	return checkRepeated(commands, index);
}

/** What is wrong with an entry of the palette, or `null`. Both of its parts may still be empty. */
export function checkPaletteColor(list: PaletteColor[], index: number): string | null {
	const { name, color } = list[index] ?? { name: '', color: '' };
	if (name !== '' && !isColorName(name)) return 'A name has only letters, digits and hyphens, and starts with a letter.';
	if (color !== '' && !isColor(color)) return 'Write the name of a CSS color, or a hex value such as #1e90ff.';
	return name === '' ? null : checkRepeated(list.map((other) => other.name), index);
}

function checkRepeated(names: string[], index: number): string | null {
	const name = names[index] ?? '';
	return names.indexOf(name) < index ? `${name} is in the list already. Only the first one counts.` : null;
}

export function labelSizesOf(list: LabelSize[]): Map<string, Size> {
	return firstOfEach(list.map(({ command, size }) => [command, size]));
}

/** The colours that can be used: those with a proper name and a proper value. */
export function colorsOf(palette: PaletteColor[]): Map<string, string> {
	const filled = palette.map(({ name, color }) => ({ name, color: color || defaultColorOf(name) }));
	const valid = filled.filter(({ name, color }) => isColorName(name) && isColor(color));
	return firstOfEach(valid.map(({ name, color }) => [name, color]));
}

/**
 * The colour that one of the plugin's own settings names: a colour of the palette, or a CSS colour
 * as it is written. Nothing for what is empty or no colour, so that it counts as empty.
 *
 * @param isCssColor Whether the browser knows the colour.
 */
export function colorOf(name: string, palette: ReadonlyMap<string, string>, isCssColor: (color: string) => boolean): string {
	const color = palette.get(name) ?? name;
	return isWhole(color) && isCssColor(color) ? color : '';
}

/**
 * Whether a colour ends where it is written. In a style rule, a bracket, a quote or a comment
 * that is left open takes the rules behind it along, and the browser accepts some of them.
 */
function isWhole(color: string): boolean {
	// What colours are written with, such as `rgb(0 0 0 / 50%)` and `var(--my-color)`.
	if (!/^[\w #%.,()/+-]+$/.test(color)) return false;
	let depth = 0;
	for (const char of color) {
		if (char === '(') depth++;
		if (char === ')' && --depth < 0) return false;
	}
	return depth === 0;
}

/** The colour that a name of the default palette has there, which it keeps while its own is empty. Else nothing. */
export function defaultColorOf(name: string): string {
	return DEFAULT_SETTINGS.palette.find((color) => color.name === name)?.color ?? '';
}

/** Of entries with the same name, the first one counts. */
function firstOfEach<T>(entries: [string, T][]): Map<string, T> {
	// A map keeps the last one.
	return new Map(entries.reverse());
}

function isPaletteColor(value: unknown): value is PaletteColor {
	return isRecord(value) && typeof value.name === 'string' && typeof value.color === 'string';
}

function isLabelSize(value: unknown): value is LabelSize {
	return isRecord(value) && typeof value.command === 'string' && (SIZES as readonly unknown[]).includes(value.size);
}

function isHeadingLevels(value: unknown): value is HeadingLevels {
	return (HEADING_LEVELS as readonly unknown[]).includes(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null;
}
