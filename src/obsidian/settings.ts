/** The settings screen. */
import { type App, type Plugin, PluginSettingTab, type Setting, type SettingDefinitionItem } from 'obsidian';
import { hasLabel, SIZES, type Size } from '../core/display/label-size';
import type { PaletteColor } from '../core/display/palette';
import { ENVIRONMENTS } from '../core/display/row-gap';
import { annotationExamples } from '../core/engine/annotation';
import {
	checkEnvironments,
	checkLabelSize,
	checkPaletteColor,
	checkRowGapSize,
	type LabelSize,
	type Settings,
} from '../core/settings';

/** The plugin, which keeps the settings and puts them to use. */
export interface SettingsOwner extends Plugin {
	settings: Settings;
	/** The names in snippets.js that write a note, such as `where`. */
	readonly annotations: string[];
	changeSettings(change: Partial<Settings>): Promise<void>;
}

export class SettingsTab extends PluginSettingTab {
	constructor(app: App, private readonly owner: SettingsOwner) {
		super(app, owner);
	}

	getSettingDefinitions(): SettingDefinitionItem<keyof Settings>[] {
		const { settings } = this.owner;
		const hasGap = (): boolean => this.owner.settings.rowGap;
		// Whether an entry repeats another one depends on the whole list.
		const checkLabelSizes: (() => void)[] = [];
		const checkColors: (() => void)[] = [];
		return [
			{
				type: 'group',
				heading: 'Row Gap',
				items: [
					{
						name: 'Show a Gap Between Rows',
						desc: 'Shows \\\\ as \\\\[0.5em]. The note itself does not change.',
						control: { type: 'toggle', key: 'rowGap' },
					},
					{
						name: 'Gap',
						desc: 'A length such as 0.5em or 6pt.',
						control: { type: 'text', key: 'rowGapSize', validate: (value) => checkRowGapSize(value) ?? undefined },
						visible: hasGap,
					},
					{
						name: 'Environments',
						desc: describe('Names with commas between them. align stands for align* too. You can use:', Object.entries(ENVIRONMENTS)),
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
				heading: 'Label Size of Braces and Arrows',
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
				type: 'group',
				heading: 'Color Palette',
				items: [
					{
						name: 'Colors in Formulas and Text',
						desc: describe('Write the name of a color. It is shown in the color of the list below.', [
							['Type color in a formula', ['\\textcolor{green}{x}']],
							['Type color-green in text', ['<span style="color: green;">x</span>']],
						]),
					},
				],
			},
			{
				type: 'list',
				heading: 'Colors',
				emptyState: 'Colors look the way they are named.',
				items: settings.palette.map((color, index) => ({
					id: `color-${index}`,
					name: color.name || 'Color',
					searchable: false,
					render: (setting: Setting) => this.renderColor(setting, color, index, checkColors),
				})),
				addItem: {
					name: 'Add a color',
					action: () => this.setList('palette', [...this.owner.settings.palette, { name: '', color: '' }]),
				},
				onDelete: (index) => this.setList('palette', without(this.owner.settings.palette, index)),
			},
			{
				type: 'group',
				heading: 'LaTeX Conventions',
				items: [
					{
						name: 'Comma in Cases',
						desc: 'Shift+Enter ends a row of cases with a comma.',
						control: { type: 'toggle', key: 'casesComma' },
					},
					{
						name: 'Column for Notes',
						desc: describe('Puts a column or a gap in front of a note in a block formula.', [
							['Works for', this.owner.annotations],
							...annotationExamples().map(([place, result]): [string, string[]] => [place, [result]]),
						]),
						control: { type: 'toggle', key: 'annotationPrefix' },
					},
				],
			},
			{
				type: 'group',
				heading: 'Quotes',
				items: [
					{
						name: 'Show the Result While Editing',
						desc: 'Shows a block formula below its source while the cursor is in it. Callouts never do.',
						control: { type: 'toggle', key: 'quoteResult' },
					},
				],
			},
			{
				type: 'group',
				heading: 'Status Bar',
				items: [
					{
						name: 'Show the Place of the Cursor',
						desc: 'Shows how the plugin reads the formula around the cursor. Helps to find mistakes of the plugin.',
						control: { type: 'toggle', key: 'statusBar' },
					},
				],
			},
		];
	}

	getControlValue(key: string): unknown {
		return this.owner.settings[key as keyof Settings];
	}

	async setControlValue(key: string, value: unknown): Promise<void> {
		await this.owner.changeSettings({ [key]: value });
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
	}

	private setList<K extends 'labelSizes' | 'palette'>(key: K, list: Settings[K]): void {
		void this.owner.changeSettings({ [key]: list });
		this.update();
	}
}

function without<T>(list: T[], index: number): T[] {
	return list.filter((_, other) => other !== index);
}

function replaced<T extends object>(list: T[], index: number, item: T): T[] {
	return list.map((old, other) => (other === index ? { ...item } : old));
}

/** A sentence and a table with LaTeX or HTML in the second column. */
function describe(text: string, rows: [label: string, code: string[]][]): DocumentFragment {
	return createFragment((desc) => {
		desc.appendText(text);
		const table = desc.createEl('table', { cls: 'latex-toolkit-setting-table' });
		for (const [label, codes] of rows) {
			const row = table.createEl('tr');
			row.createEl('td', { text: label });
			const cell = row.createEl('td');
			for (const code of codes) {
				cell.createEl('code', { text: code });
				cell.appendText(' ');
			}
		}
	});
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
