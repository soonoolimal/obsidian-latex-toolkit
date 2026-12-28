/** The settings screen. */
import { type App, type Plugin, PluginSettingTab, type Setting, type SettingDefinitionItem } from 'obsidian';
import { hasLabel, SIZES, type Size } from '../core/display/label-size';
import type { PaletteColor } from '../core/display/palette';
import { environmentLabel, ENVIRONMENTS, environmentSample } from '../core/display/row-gap';
import { annotationExamples } from '../core/engine/annotation';
import { checkLabelSize, checkPaletteColor, checkRowGapSize, type LabelSize, type Settings } from '../core/settings';
import { canDraw } from './mathjax';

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
						desc: 'Draws \\\\ as \\\\[0.5em]. The note stays as it is, and so does a gap written in it.',
						control: { type: 'toggle', key: 'rowGap' },
					},
					{
						name: 'Gap',
						desc: 'A length such as 0.5em or 6pt.',
						control: { type: 'text', key: 'rowGapSize', validate: (value) => checkRowGapSize(value) ?? undefined },
						visible: hasGap,
					},
				],
			},
			{
				type: 'list',
				heading: 'Environments with a Row Gap',
				visible: hasGap,
				emptyState: 'Rows have no gap in any environment.',
				items: settings.rowGapEnvironments.map((name, index) => ({
					id: `environment-${index}`,
					name: `\\begin{${name}}`,
					searchable: false,
					render: (setting: Setting) => this.renderEnvironment(setting, name, index),
				})),
				addItem: {
					name: 'Add an environment',
					action: () =>
						this.setList('rowGapEnvironments', [
							...this.owner.settings.rowGapEnvironments,
							...this.otherEnvironments().slice(0, 1),
						]),
				},
				onDelete: (index) => this.setList('rowGapEnvironments', without(this.owner.settings.rowGapEnvironments, index)),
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
				type: 'list',
				heading: 'Color Palette',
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
						desc: 'Shift+Enter puts a comma after the condition, also in a row with only a condition, such as \\text{otherwise}.',
						control: { type: 'toggle', key: 'casesComma' },
					},
					{
						name: 'Column for Notes',
						desc: describeAnnotations(this.owner.annotations),
						control: { type: 'toggle', key: 'annotationPrefix' },
					},
				],
			},
			{
				type: 'group',
				heading: 'Status Bar',
				items: [
					{
						name: 'Show the Place of the Cursor',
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

	/** One row: an environment, to be replaced by one that is not in the list. */
	private renderEnvironment(setting: Setting, name: string, index: number): void {
		setting.setErrorMessage(canDraw(environmentSample(name)) ? null : `Obsidian does not support ${name}.`);
		setting.addDropdown((dropdown) =>
			dropdown
				.addOptions(Object.fromEntries([name, ...this.otherEnvironments()].map((other) => [other, environmentLabel(other)])))
				.setValue(name)
				.onChange((value) => {
					const list = this.owner.settings.rowGapEnvironments;
					this.setList('rowGapEnvironments', list.map((old, other) => (other === index ? value : old)));
				}),
		);
	}

	/** The environments that can be added to the list. */
	private otherEnvironments(): string[] {
		const { rowGapEnvironments } = this.owner.settings;
		return ENVIRONMENTS.filter((name) => !rowGapEnvironments.includes(name) && canDraw(environmentSample(name)));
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

	private setList<K extends 'rowGapEnvironments' | 'labelSizes' | 'palette'>(key: K, list: Settings[K]): void {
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

/** Tells for which names and in which places something is put in front of a note (docs/features.md 5.2). */
function describeAnnotations(names: string[]): DocumentFragment {
	return createFragment((desc) => {
		desc.appendText('In a block formula, puts a column or a gap in front of these names from snippets.js:');
		for (const name of names) {
			desc.appendText(' ');
			desc.createEl('code', { text: name });
		}
		for (const { result, place } of annotationExamples()) {
			const line = desc.createDiv();
			line.createEl('code', { text: result });
			line.appendText(` ${place}`);
		}
		desc.createDiv({ text: 'Adds nothing without a formula before the name, or with a column or a gap there already.' });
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
