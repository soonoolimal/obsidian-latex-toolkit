/** The settings screen. */
import {
	type App,
	ConfirmationModal,
	type ExtraButtonComponent,
	type Plugin,
	PluginSettingTab,
	type Setting,
	type SettingDefinitionItem,
} from 'obsidian';
import { hasLabel, SIZES, type Size } from '../core/display/label-size';
import type { PaletteColor } from '../core/display/palette';
import {
	checkBlockSize,
	checkEnvironments,
	checkListSize,
	checkLabelSize,
	checkNoteWords,
	checkPaletteColor,
	checkRowGapSize,
	colorsOf,
	DEFAULT_SETTINGS,
	type LabelSize,
	readSettings,
	type Settings,
} from '../core/settings';
import type { SnippetEntry } from '../core/snippets/validate';

/** The plugin, which keeps the settings and puts them to use. */
export interface SettingsOwner extends Plugin {
	settings: Settings;
	/** What snippets.js has for formulas. */
	readonly formulaNames: SnippetEntry[];
	/** Its names in the group `custom`. */
	readonly customNames: SnippetEntry[];
	changeSettings(change: Partial<Settings>): Promise<void>;
}

/** Stands before the names in the key of their switch, which are on lines of their own. */
const CUSTOM = 'custom:';

type ControlKey = keyof Settings | `${typeof CUSTOM}${string}`;

export class SettingsTab extends PluginSettingTab {
	constructor(app: App, private readonly owner: SettingsOwner) {
		super(app, owner);
		// For the line break in descriptions (styles.css).
		this.containerEl.classList.add('latex-toolkit-settings');
	}

	getSettingDefinitions(): SettingDefinitionItem<ControlKey>[] {
		const { settings, formulaNames, customNames } = this.owner;
		const notes = formulaNames.filter(({ group }) => group === 'env.annotations').map(({ name }) => name);
		const hasGap = (): boolean => this.owner.settings.rowGap;
		// Whether an entry repeats another one depends on the whole list.
		const checkLabelSizes: (() => void)[] = [];
		const checkColors: (() => void)[] = [];
		return [
			{
				type: 'group',
				...this.headingOf('LaTeX Conventions', ['casesComma', 'noteWords', 'annotationPrefix']),
				items: [
					{
						name: 'Comma in Cases',
						desc: 'Shift+Enter ends each row of cases with a comma.',
						control: { type: 'toggle', key: 'casesComma' },
					},
					{
						name: 'Words for Notes',
						desc: withDefault('Separate words with spaces. Typing where gives \\text{where }.', 'noteWords'),
						control: {
							type: 'text',
							key: 'noteWords',
							validate: (value) => checkNoteWords(value, (word) => formulaNames.some(({ name }) => name === word)) ?? undefined,
						},
					},
					{
						name: 'Column for Notes',
						desc: `Puts && (align and its variants), & (cases) or \\qquad (elsewhere) before ${listOf([...notes, 'the words above'])}.`,
						control: { type: 'toggle', key: 'annotationPrefix' },
					},
				],
			},
			{
				type: 'group',
				...this.headingOf('Row Gap', ['rowGap', 'rowGapSize', 'rowGapEnvironments']),
				items: [
					{
						name: 'Show a Gap Between Rows',
						desc: 'Shows \\\\ as \\\\[0.5em]. The note itself does not change.',
						control: { type: 'toggle', key: 'rowGap' },
					},
					{
						name: 'Gap',
						desc: withDefault('A length such as 0.5em or 6pt.', 'rowGapSize'),
						control: { type: 'text', key: 'rowGapSize', validate: (value) => checkRowGapSize(value) ?? undefined },
						visible: hasGap,
					},
					{
						name: 'Environments',
						desc: withDefault(
							'Separate names with spaces. Supported: align, gather, cases, split, multline, alignat, flalign, eqnarray, array, and matrices such as bmatrix. Each includes its * version. Versions with -ed, such as aligned, can be added too.',
							'rowGapEnvironments',
						),
						control: {
							type: 'text',
							key: 'rowGapEnvironments',
							validate: (value) => checkEnvironments(value) ?? undefined,
						},
						visible: hasGap,
					},
				],
			},
			{
				type: 'list',
				...this.headingOf('Label Size of Braces and Arrows', ['labelSizes']),
				emptyState: 'Labels have the size that LaTeX gives them.',
				items: settings.labelSizes.map((labelSize, index) => ({
					id: `label-size-${index}`,
					name: exampleOf(labelSize.command),
					searchable: false,
					render: (setting: Setting) => this.renderLabelSize(setting, labelSize, index, checkLabelSizes),
				})),
				addItem: {
					name: 'Add a command',
					action: () => this.setList('labelSizes', [...this.owner.settings.labelSizes, { command: '', size: 'large' }]),
				},
				onDelete: (index) => this.setList('labelSizes', without(this.owner.settings.labelSizes, index)),
			},
			{
				// A list, so that the rows stand as close together as those of the label sizes.
				type: 'list',
				...this.headingOf('Color Palette', ['palette']),
				items: [
					{
						name: 'Colors in Formulas and Text',
						desc: 'Write \\textcolor{green}{x} in a formula, or type color-green in text.',
					},
					...settings.palette.map((color, index) => ({
						id: `color-${index}`,
						name: color.name || 'Color',
						searchable: false,
						render: (setting: Setting) => this.renderColor(setting, color, index, checkColors),
					})),
				],
				addItem: {
					name: 'Add a color',
					action: () => this.setList('palette', [...this.owner.settings.palette, { name: '', color: '' }]),
				},
				// No `onDelete`, which would put a button on the description too. Each colour has its own.
			},
			{
				type: 'group',
				...this.headingOf('Block Formulas', ['blockSize', 'blockScroll']),
				items: [
					{
						name: 'Size',
						desc: withDefault('How large block formulas are next to the text. 1 is the size of the text.', 'blockSize'),
						control: { type: 'text', key: 'blockSize', validate: (value) => checkBlockSize(value) ?? undefined },
					},
					{
						name: 'Scroll Wide Formulas',
						desc: 'A block formula that is wider than the text can be scrolled sideways.',
						control: { type: 'toggle', key: 'blockScroll' },
					},
				],
			},
			{
				// A list for the same reason.
				type: 'list',
				...this.headingOf('Custom Names and Styles', ['custom', 'customOff']),
				items: [
					{
						name: 'Use Custom Names and Styles',
						desc: 'The names in the custom group of snippets.js, and their styles in snippets.css. A name turned off below keeps its style.',
						control: { type: 'toggle', key: 'custom' },
					},
					...[...namesByResult(customNames)].map(([result, names]) => ({
						name: names.map((name) => name.trim()).join(', '),
						desc: beginningOf(result),
						control: { type: 'toggle' as const, key: `${CUSTOM}${names.join('\n')}` as const },
						visible: (): boolean => this.owner.settings.custom,
					})),
				],
			},
			{
				type: 'group',
				...this.headingOf('Equation Citations', ['numberByHeadings', 'citationColor', 'missingColor', 'listWidth', 'listHeight']),
				items: [
					{
						name: 'Number by Headings',
						desc: 'The command Autonumber equations starts each number with those of the headings above, as in 1.2.3. Turned off, it counts through the note: 1, 2, 3.',
						control: { type: 'toggle', key: 'numberByHeadings' },
					},
					{
						name: 'Color',
						desc: 'For a citation such as Eq. 1.1. Write a name from the Color Palette or a CSS color such as #1e90ff. Empty, it is the accent color of Obsidian.',
						render: (setting: Setting) => this.renderOwnColor(setting, 'citationColor', '--color-accent'),
					},
					{
						name: 'Color of Missing Numbers',
						desc: 'A citation shows ??? for a number that no equation has. Empty, it is the error color of Obsidian.',
						render: (setting: Setting) => this.renderOwnColor(setting, 'missingColor', '--text-error'),
					},
					{
						name: 'List Width',
						desc: 'Width of the list that completes a number, in pixels. Empty, the list is as wide as its formulas. A formula that does not fit can be scrolled.',
						control: { type: 'text', key: 'listWidth', placeholder: 'Fit', validate: (value) => checkListSize(value) ?? undefined },
					},
					{
						name: 'List Height',
						desc: withDefault(
							'The list is at most this high, in pixels. A longer list can be scrolled. Empty, Obsidian sets its height.',
							'listHeight',
						),
						control: { type: 'text', key: 'listHeight', placeholder: 'Auto', validate: (value) => checkListSize(value) ?? undefined },
					},
				],
			},
			{
				type: 'group',
				...this.headingOf('Editor', ['quoteResult', 'statusBar']),
				items: [
					{
						name: 'Show the Result in Quotes While Editing',
						desc: 'For block formulas. Turned off, only the source is shown while you edit, as Obsidian always does in callouts.',
						control: { type: 'toggle', key: 'quoteResult' },
					},
					{
						name: 'Show the Place of the Cursor in the Status Bar',
						desc: 'Shows how the plugin reads the formula around the cursor. For finding mistakes of the plugin.',
						control: { type: 'toggle', key: 'statusBar' },
					},
				],
			},
			{
				type: 'group',
				heading: 'Reset',
				items: [
					{
						name: 'Reset to Defaults',
						desc: 'Puts all settings above back to their defaults. Does not change snippets.js.',
						render: (setting: Setting) => {
							setting.addButton((button) => button.setButtonText('Reset').onClick(() => this.confirmReset()));
						},
					},
				],
			},
		];
	}

	getControlValue(key: string): unknown {
		if (key.startsWith(CUSTOM)) {
			return !namesIn(key).some((name) => this.owner.settings.customOff.includes(name));
		}
		return this.owner.settings[key as keyof Settings];
	}

	async setControlValue(key: string, value: unknown): Promise<void> {
		if (key.startsWith(CUSTOM)) {
			const names = namesIn(key);
			const others = this.owner.settings.customOff.filter((other) => !names.includes(other));
			await this.owner.changeSettings({ customOff: value ? others : [...others, ...names] });
		} else {
			await this.owner.changeSettings({ [key]: value });
		}
		this.refreshDomState();
	}

	/**
	 * One row: the command and its size.
	 *
	 * @param checks What to call after a change, one for each row.
	 */
	private renderLabelSize(setting: Setting, { command, size }: LabelSize, index: number, checks: (() => void)[]): void {
		const current = { command, size };
		const check = (): void => {
			const error = checkLabelSize(this.owner.settings.labelSizes, index);
			setting.setName(exampleOf(current.command)).setErrorMessage(error);
		};
		const change = (part: Partial<LabelSize>): void => {
			Object.assign(current, part);
			void this.owner.changeSettings({ labelSizes: replaced(this.owner.settings.labelSizes, index, current) });
			for (const checkRow of checks) checkRow();
		};
		check();
		checks.push(check);
		setting.addText((text) =>
			text
				.setPlaceholder('underbrace')
				.setValue(command)
				.onChange((value) => change({ command: value.trim().replace(/^\\/, '') })),
		);
		setting.addDropdown((dropdown) =>
			dropdown
				.addOptions(Object.fromEntries(SIZES.map((name) => [name, name])))
				.setValue(size)
				.onChange((value) => change({ size: value as Size })),
		);
	}

	/** One row: the name in notes and the colour that is shown for it. */
	private renderColor(setting: Setting, { name, color }: PaletteColor, index: number, checks: (() => void)[]): void {
		const current = { name, color };
		const check = (): void => {
			const error = checkPaletteColor(this.owner.settings.palette, index) ?? checkCssColor(current.color);
			setting.setName(current.name || 'Color').setErrorMessage(error);
			setting.nameEl.style.color = current.color;
		};
		const change = (part: Partial<PaletteColor>): void => {
			Object.assign(current, part);
			void this.owner.changeSettings({ palette: replaced(this.owner.settings.palette, index, current) });
			for (const checkRow of checks) checkRow();
		};
		check();
		checks.push(check);
		setting.addText((text) =>
			text
				.setPlaceholder('green')
				.setValue(name)
				.onChange((value) => change({ name: value.trim() })),
		);
		setting.addText((text) => {
			let isTyping = false;
			setting.addColorPicker((picker) => {
				picker.setValue(toHex(color)).onChange((value) => {
					if (isTyping) return;
					text.setValue(value);
					change({ color: value });
				});
				text
					.setPlaceholder('limegreen')
					.setValue(color)
					.onChange((value) => {
						change({ color: value.trim() });
						isTyping = true;
						picker.setValue(toHex(current.color));
						isTyping = false;
					});
			});
		});
		setting.addExtraButton((button) =>
			button
				.setIcon('trash-2')
				.setTooltip('Delete')
				.onClick(() => this.setList('palette', without(this.owner.settings.palette, index))),
		);
	}

	/**
	 * One row: a colour that may be left to Obsidian.
	 *
	 * @param fallback The variable of Obsidian that holds the colour then.
	 */
	private renderOwnColor(setting: Setting, key: 'citationColor' | 'missingColor', fallback: string): void {
		const colors = colorsOf(this.owner.settings.palette);
		/** What the colour picker shows for it. */
		const hexOf = (color: string): string =>
			toHex(color === '' ? getComputedStyle(document.body).getPropertyValue(fallback).trim() : (colors.get(color) ?? color));
		const check = (color: string): void => {
			setting.setErrorMessage(colors.has(color) ? null : checkCssColor(color));
		};
		const change = (color: string): void => {
			check(color);
			void this.owner.changeSettings({ [key]: color });
		};
		const color = this.owner.settings[key];
		check(color);
		setting.addText((text) => {
			let isTyping = false;
			setting.addColorPicker((picker) => {
				picker.setValue(hexOf(color)).onChange((value) => {
					if (isTyping) return;
					text.setValue(value);
					change(value);
				});
				text
					.setPlaceholder('Default')
					.setValue(color)
					.onChange((value) => {
						change(value.trim());
						isTyping = true;
						picker.setValue(hexOf(value.trim()));
						isTyping = false;
					});
			});
		});
	}

	/** The heading of a group, with a button that puts the settings of the group back to their defaults. */
	private headingOf(
		heading: string,
		keys: (keyof Settings)[],
	): { heading: string; extraButtons: ((button: ExtraButtonComponent) => unknown)[] } {
		const reset = (button: ExtraButtonComponent): unknown =>
			button
				.setIcon('rotate-ccw')
				.setTooltip('Reset to defaults')
				.onClick(() => this.confirmReset(heading, keys));
		return { heading, extraButtons: [reset] };
	}

	/**
	 * Asks first, because what was typed in is lost.
	 *
	 * @param heading The group to put back. Without it, all settings.
	 */
	private confirmReset(heading?: string, keys?: (keyof Settings)[]): void {
		const what =
			heading === undefined
				? 'Your colors, label sizes, environments and words for notes are replaced by the defaults.'
				: 'The settings of this group are replaced by their defaults.';
		new ConfirmationModal(this.app)
			.setTitle(heading === undefined ? 'Reset to defaults?' : `Reset ${heading}?`)
			.setContent(`${what} This cannot be undone.`)
			.addButton((button) => button.setButtonText('Reset').setDestructive().onClick(() => this.reset(keys)))
			.addCancelButton()
			.open();
	}

	private reset(keys?: (keyof Settings)[]): void {
		const defaults = readSettings(null);
		void this.owner.changeSettings(keys ? Object.fromEntries(keys.map((key) => [key, defaults[key]])) : defaults);
		this.update();
	}

	private setList<K extends 'labelSizes' | 'palette'>(key: K, list: Settings[K]): void {
		void this.owner.changeSettings({ [key]: list });
		this.update();
	}
}

/** A description with the value that Reset to Defaults brings back, on a line of its own. */
function withDefault(
	desc: string,
	key: 'noteWords' | 'rowGapSize' | 'rowGapEnvironments' | 'blockSize' | 'listHeight',
): string {
	return `${desc}\n(Default: ${DEFAULT_SETTINGS[key]})`;
}

function without<T>(list: T[], index: number): T[] {
	return list.filter((_, other) => other !== index);
}

function replaced<T extends object>(list: T[], index: number, item: T): T[] {
	return list.map((old, other) => (other === index ? { ...item } : old));
}

/** Writes `a, b and c`. */
function listOf(items: string[]): string {
	return [items.slice(0, -1).join(', '), ...items.slice(-1)].filter(Boolean).join(' and ');
}

/** Names that do the same, such as `h4` and `#### `, stand together. */
function namesByResult(entries: SnippetEntry[]): Map<string, string[]> {
	const names = new Map<string, string[]>();
	for (const { name, result } of entries) names.set(result.block, [...(names.get(result.block) ?? []), name]);
	return names;
}

function namesIn(key: string): string[] {
	return key.slice(CUSTOM.length).split('\n');
}

/** The tag that a template starts with, or its first line up to the first hole. */
function beginningOf(template: string): string {
	return /^(?:<[^>]*>|[^$\n]*)/.exec(template)?.[0].trim() ?? '';
}

/** Shows where the label of a command stands. */
function exampleOf(command: string): string {
	if (!hasLabel(command)) return 'Command';
	if (command === 'overbrace') return '\\overbrace{ }^{label}';
	return command === 'underbrace' ? '\\underbrace{ }_{label}' : `\\${command}[label]{label}`;
}

/** Finds names that no browser knows, such as `limgreen`. */
function checkCssColor(color: string): string | null {
	return color === '' || CSS.supports('color', color) ? null : `${color} is not a CSS color.`;
}

/** What the colour picker can show. */
function toHex(color: string): string {
	const context = document.createElement('canvas').getContext('2d');
	if (!context) return '#000000';
	context.fillStyle = color;
	// Without a colour of its own, as in `transparent`, it gives another notation.
	return context.fillStyle.startsWith('#') ? context.fillStyle : '#000000';
}
