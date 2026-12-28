/** The settings of the plugin, as they stand in data.json (docs/features.md 5, 6). */
import { hasLabel, SIZES, type Size } from './display/label-size';
import { isColor, isColorName, type PaletteColor } from './display/palette';
import { isLength, readEnvironments } from './display/row-gap';

export interface LabelSize {
	/** Without the backslash, such as `underbrace`. */
	command: string;
	size: Size;
}

export interface Settings {
	rowGap: boolean;
	/** A length such as `0.5em`. */
	rowGapSize: string;
	/** Names with commas between them. */
	rowGapEnvironments: string;
	labelSizes: LabelSize[];
	palette: PaletteColor[];
	/** Whether Shift+Enter puts a comma behind the condition in `cases`. */
	casesComma: boolean;
	/** Whether `where`, `if` and the like get `&&` or `\qquad` in front. */
	annotationPrefix: boolean;
	statusBar: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
	rowGap: true,
	rowGapSize: '0.5em',
	rowGapEnvironments: 'align, gather, cases',
	labelSizes: ['underbrace', 'overbrace', 'xrightarrow', 'xleftarrow'].map((command) => ({ command, size: 'large' })),
	palette: [
		{ name: 'red', color: 'crimson' },
		{ name: 'orange', color: 'orange' },
		{ name: 'green', color: 'limegreen' },
		{ name: 'blue', color: 'dodgerblue' },
		{ name: 'purple', color: 'mediumorchid' },
		{ name: 'gray', color: 'gray' },
	],
	casesComma: true,
	annotationPrefix: true,
	statusBar: false,
};

/** Reads data.json. What is missing or of the wrong kind gets its default. */
export function readSettings(data: unknown): Settings {
	const saved = isRecord(data) ? data : {};
	const flag = (key: keyof Settings, fallback: boolean): boolean => {
		const value = saved[key];
		return typeof value === 'boolean' ? value : fallback;
	};
	const { rowGapSize, rowGapEnvironments, labelSizes, palette } = saved;
	return {
		rowGap: flag('rowGap', DEFAULT_SETTINGS.rowGap),
		rowGapSize: checkRowGapSize(rowGapSize) === null ? String(rowGapSize) : DEFAULT_SETTINGS.rowGapSize,
		rowGapEnvironments: typeof rowGapEnvironments === 'string' ? rowGapEnvironments : DEFAULT_SETTINGS.rowGapEnvironments,
		labelSizes: (Array.isArray(labelSizes) ? labelSizes.filter(isLabelSize) : DEFAULT_SETTINGS.labelSizes).map(
			({ command, size }) => ({ command, size }),
		),
		palette: (Array.isArray(palette) ? palette.filter(isPaletteColor) : DEFAULT_SETTINGS.palette).map(
			({ name, color }) => ({ name, color }),
		),
		casesComma: flag('casesComma', DEFAULT_SETTINGS.casesComma),
		annotationPrefix: flag('annotationPrefix', DEFAULT_SETTINGS.annotationPrefix),
		statusBar: flag('statusBar', DEFAULT_SETTINGS.statusBar),
	};
}

/** What is wrong with a gap, or `null`. */
export function checkRowGapSize(size: unknown): string | null {
	return typeof size === 'string' && isLength(size) ? null : 'Not a length. Write a number and a unit, such as 0.5em or 6pt.';
}

/** What is wrong with a list of environments, or `null`. */
export function checkEnvironments(list: string): string | null {
	return /^[A-Za-z*,\s]*$/.test(list) && readEnvironments(list).size > 0
		? null
		: 'Write names of environments with commas between them, such as align, gather.';
}

/** What is wrong with a command whose labels get a size, or `null`. It may still be empty. */
export function checkLabelCommand(command: string): string | null {
	if (command === '' || hasLabel(command)) return null;
	return `${command} is not supported. Write underbrace, overbrace, or an arrow such as xrightarrow.`;
}

/** What is wrong with the name of a colour, or `null`. It may still be empty. */
export function checkColorName(name: string): string | null {
	return name === '' || isColorName(name) ? null : 'A name has only letters, digits and hyphens, and starts with a letter.';
}

/** What is wrong with a colour, or `null`. It may still be empty. */
export function checkColor(color: string): string | null {
	return color === '' || isColor(color) ? null : 'Write the name of a CSS color, or a hex value such as #1e90ff.';
}

/** The colours that can be used: those with a proper name and a proper value. */
export function colorsOf(palette: PaletteColor[]): Map<string, string> {
	const valid = palette.filter(({ name, color }) => isColorName(name) && isColor(color));
	return new Map(valid.map(({ name, color }) => [name, color]));
}

function isPaletteColor(value: unknown): value is PaletteColor {
	return isRecord(value) && typeof value.name === 'string' && typeof value.color === 'string';
}

function isLabelSize(value: unknown): value is LabelSize {
	return isRecord(value) && typeof value.command === 'string' && (SIZES as readonly unknown[]).includes(value.size);
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null;
}
