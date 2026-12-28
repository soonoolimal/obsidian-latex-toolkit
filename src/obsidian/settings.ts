/** The settings screen. */
import { type App, type Plugin, PluginSettingTab, type Setting, type SettingDefinitionItem } from 'obsidian';
import { SIZES, type Size } from '../core/display/label-size';
import type { PaletteColor } from '../core/display/palette';
import {
	checkColor,
	checkColorName,
	checkEnvironments,
	checkLabelCommand,
	checkRowGapSize,
	type LabelSize,
	type Settings,
} from '../core/settings';

/** The plugin, which keeps the settings and puts them to use. */
export interface SettingsOwner extends Plugin {
	settings: Settings;
	changeSettings(change: Partial<Settings>): Promise<void>;
}

export class SettingsTab extends PluginSettingTab {
	constructor(app: App, private readonly owner: SettingsOwner) {
		super(app, owner);
	}

	getSettingDefinitions(): SettingDefinitionItem<keyof Settings>[] {
		const hasNoGap = (): boolean => !this.owner.settings.rowGap;
		return [
			{
				type: 'group',
				heading: 'Row gap',
				items: [
					{
						name: 'Show a gap between rows',
						desc: 'Draws \\\\ as \\\\[0.5em]. The note stays as it is, and so does a gap written in it.',
						control: { type: 'toggle', key: 'rowGap' },
					},
					{
						name: 'Gap',
						desc: 'A length such as 0.5em or 6pt.',
						control: {
							type: 'text',
							key: 'rowGapSize',
							validate: (value) => checkRowGapSize(value) ?? undefined,
							disabled: hasNoGap,
						},
					},
					{
						name: 'Environments',
						desc: 'Names with commas between them. align stands for align* too.',
						control: {
							type: 'text',
							key: 'rowGapEnvironments',
							validate: (value) => checkEnvironments(value) ?? undefined,
							disabled: hasNoGap,
						},
					},
				],
			},
			{
				type: 'list',
				heading: 'Label size of braces and arrows',
				emptyState: 'Labels have the size that LaTeX gives them.',
				items: this.owner.settings.labelSizes.map((labelSize, index) => ({
					id: `label-size-${index}`,
					name: exampleOf(labelSize.command),
					searchable: false,
					render: (setting: Setting) => this.renderLabelSize(setting, labelSize, index),
				})),
				addItem: {
					name: 'Add a command',
					action: () => this.setList('labelSizes', [...this.owner.settings.labelSizes, { command: '', size: 'large' }]),
				},
				onDelete: (index) => this.setList('labelSizes', without(this.owner.settings.labelSizes, index)),
			},
			{
				type: 'list',
				heading: 'Color palette',
				emptyState: 'Colors look the way they are named.',
				items: this.owner.settings.palette.map((color, index) => ({
					id: `color-${index}`,
					name: color.name || 'Color',
					searchable: false,
					render: (setting: Setting) => this.renderColor(setting, color, index),
				})),
				addItem: {
					name: 'Add a color',
					action: () => this.setList('palette', [...this.owner.settings.palette, { name: '', color: '' }]),
				},
				onDelete: (index) => this.setList('palette', without(this.owner.settings.palette, index)),
			},
			{
				type: 'group',
				heading: 'LaTeX conventions',
				items: [
					{
						name: 'Comma in cases',
						desc: 'Shift+Enter puts a comma after the condition.',
						control: { type: 'toggle', key: 'casesComma' },
					},
					{
						name: 'Column for notes',
						desc: 'Puts &&, & or \\qquad in front of words such as where and if.',
						control: { type: 'toggle', key: 'annotationPrefix' },
					},
				],
			},
			{
				type: 'group',
				heading: 'Status bar',
				items: [
					{
						name: 'Show the place of the cursor',
						desc: 'Tells how the plugin reads the formula around the cursor.',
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

	/** One row: the command and its size. */
	private renderLabelSize(setting: Setting, { command, size }: LabelSize, index: number): void {
		const current = { command, size };
		const change = (part: Partial<LabelSize>): void => {
			Object.assign(current, part);
			void this.owner.changeSettings({ labelSizes: replaced(this.owner.settings.labelSizes, index, current) });
		};
		setting.setErrorMessage(checkLabelCommand(command));
		setting.addText((text) =>
			text
				.setPlaceholder('underbrace')
				.setValue(command)
				.onChange((value) => {
					const typed = value.trim().replace(/^\\/, '');
					setting.setName(exampleOf(typed)).setErrorMessage(checkLabelCommand(typed));
					change({ command: typed });
				}),
		);
		setting.addDropdown((dropdown) =>
			dropdown
				.addOptions(Object.fromEntries(SIZES.map((name) => [name, name])))
				.setValue(size)
				.onChange((value) => change({ size: value as Size })),
		);
	}

	/** One row: the name in notes and the colour that is shown for it. */
	private renderColor(setting: Setting, { name, color }: PaletteColor, index: number): void {
		const current = { name, color };
		const show = (): void => {
			setting.setName(current.name || 'Color').setErrorMessage(checkColorName(current.name) ?? checkCssColor(current.color));
			setting.nameEl.style.color = current.color;
		};
		const change = (part: Partial<PaletteColor>): void => {
			Object.assign(current, part);
			show();
			void this.owner.changeSettings({ palette: replaced(this.owner.settings.palette, index, current) });
		};
		show();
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

/** Shows where the label of a command stands. */
function exampleOf(command: string): string {
	if (command === '' || checkLabelCommand(command) !== null) return 'Command';
	if (command === 'overbrace') return '\\overbrace{ }^{label}';
	return command === 'underbrace' ? '\\underbrace{ }_{label}' : `\\${command}[label]{label}`;
}

/** Also finds names that no browser knows, such as `limgreen`. */
function checkCssColor(color: string): string | null {
	const error = checkColor(color);
	return error !== null || color === '' || CSS.supports('color', color) ? error : `${color} is not a CSS color.`;
}

/** What the colour picker can show. */
function toHex(color: string): string {
	const context = document.createElement('canvas').getContext('2d');
	if (!context) return '#000000';
	context.fillStyle = color;
	// Without a colour of its own, as in `transparent`, it gives another notation.
	return context.fillStyle.startsWith('#') ? context.fillStyle : '#000000';
}
