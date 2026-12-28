/** The settings screen. */
import { type App, type Plugin, PluginSettingTab, type Setting, type SettingDefinitionItem } from 'obsidian';
import { SIZES, type Size } from '../core/display/label-size';
import { checkEnvironments, checkLabelCommand, checkRowGapSize, type LabelSize, type Settings } from '../core/settings';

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
					action: () => this.changeLabelSizes((list) => [...list, { command: '', size: 'large' }]),
				},
				onDelete: (index) => this.changeLabelSizes((list) => list.filter((_, other) => other !== index)),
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
		const change = (part: Partial<LabelSize>): void => {
			const labelSizes = this.owner.settings.labelSizes.map((labelSize, other) =>
				other === index ? { ...labelSize, ...part } : labelSize,
			);
			void this.owner.changeSettings({ labelSizes });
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

	private changeLabelSizes(change: (list: LabelSize[]) => LabelSize[]): void {
		void this.owner.changeSettings({ labelSizes: change(this.owner.settings.labelSizes) });
		this.update();
	}
}

/** Shows where the label of a command stands. */
function exampleOf(command: string): string {
	if (command === '' || checkLabelCommand(command) !== null) return 'Command';
	if (command === 'overbrace') return '\\overbrace{ }^{label}';
	return command === 'underbrace' ? '\\underbrace{ }_{label}' : `\\${command}[label]{label}`;
}
