/** The settings of the plugin, as they stand in data.json (docs/features.md 5, 6). */
import { hasLabel, SIZES, type Size } from './display/label-size';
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
	const { rowGapSize, rowGapEnvironments, labelSizes } = saved;
	return {
		rowGap: flag('rowGap', DEFAULT_SETTINGS.rowGap),
		rowGapSize: checkRowGapSize(rowGapSize) === null ? String(rowGapSize) : DEFAULT_SETTINGS.rowGapSize,
		rowGapEnvironments: typeof rowGapEnvironments === 'string' ? rowGapEnvironments : DEFAULT_SETTINGS.rowGapEnvironments,
		labelSizes: (Array.isArray(labelSizes) ? labelSizes.filter(isLabelSize) : DEFAULT_SETTINGS.labelSizes).map(
			({ command, size }) => ({ command, size }),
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

function isLabelSize(value: unknown): value is LabelSize {
	return isRecord(value) && typeof value.command === 'string' && (SIZES as readonly unknown[]).includes(value.size);
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null;
}
