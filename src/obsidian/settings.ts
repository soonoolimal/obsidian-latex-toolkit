/** The settings screen. */
import {
	type App,
	type ButtonComponent,
	ConfirmationModal,
	type ExtraButtonComponent,
	Notice,
	type Plugin,
	PluginSettingTab,
	type Setting,
	type SettingDefinition,
	type SettingDefinitionItem,
	type SettingGroupItem,
	type TextComponent,
} from 'obsidian';
import { hasLabel, SIZES, type Size } from '../core/display/label-size';
import type { PaletteColor } from '../core/display/palette';
import { ENVIRONMENTS } from '../core/display/row-gap';
import { FLASH_DEFAULT, OTHER_DEFAULT } from '../core/equations/citations';
import {
	checkBlockSize,
	checkListSize,
	checkLabelSize,
	checkNoteWords,
	checkPaletteColor,
	checkRowGapSize,
	colorOf,
	colorsOf,
	defaultColorOf,
	HEADING_LEVELS,
	type HeadingLevels,
	type LabelSize,
	NOTE_WORDS,
	readSettings,
	readWords,
	type Settings,
} from '../core/settings';
import { relationsOf } from '../core/snippets/table';
import type { SnippetEntry } from '../core/snippets/validate';

/** The plugin, which keeps the settings and puts them to use. */
export interface SettingsOwner extends Plugin {
	settings: Settings;
	/** What snippets.js has for formulas. */
	readonly formulaNames: SnippetEntry[];
	/** Its names in the group `custom`. */
	readonly customNames: SnippetEntry[];
	changeSettings(change: Partial<Settings>): Promise<void>;
	/** The text of snippets.js as it is now, or why there is none. */
	readSnippetsFile(): Promise<string>;
}

/** The class of every group, whose rows keep one gap between the description and the control (styles.css). */
const GROUP = 'latex-toolkit-settings';

/** Stands before the names in the key of their switch, which are on lines of their own. */
const CUSTOM = 'custom:';

/** The key of the switch that shows snippets.js. It is not a setting: it is off when Obsidian starts and after a reset. */
const VIEW = 'view:snippets';

/**
 * The key under which Obsidian keeps the headings of the folded groups, on this device and for
 * this vault. Which groups are folded is no setting: it is not in data.json, and no reset changes it.
 */
const FOLDED = 'latex-toolkit-folded-groups';

/** The classes of the row that a folded group shows in place of its own, and of that row while its group is folded (styles.css). */
const FOLD_ROW = 'latex-toolkit-fold-row';
const IS_FOLDED = 'latex-toolkit-folded';

/** The classes of the row that shows snippets.js, and of its text (styles.css). */
const SNIPPETS = 'latex-toolkit-snippets';
const SNIPPET_TEXT = 'latex-toolkit-snippet-text';

/**
 * The classes of a setting whose items are chosen from a list (styles.css): its row, how many
 * items are chosen there, and the row below, with the list, the field for more items, what is
 * wrong with them, and the chosen items. The last row of a list of entries has such a field too.
 */
const PICK = 'latex-toolkit-pick';
const COUNT = 'latex-toolkit-count';
const CHOICES = 'latex-toolkit-choices';
const CHOICE_BOX = 'latex-toolkit-choice-box';
const CHOICE_LIST = 'latex-toolkit-choice-list';
const CHOICE_OWN = 'latex-toolkit-choice-own';
const CHOICE_ERROR = 'latex-toolkit-choice-error';
const CHOSEN = 'latex-toolkit-chosen';

type ControlKey = keyof Settings | `${typeof CUSTOM}${string}` | typeof VIEW;

/** The settings whose items are chosen from a list. Each is kept as a text with spaces between the items. */
type ListKey = 'noteWords' | 'leadingSymbols' | 'rowGapEnvironments';

interface PickList {
	key: ListKey;
	name: string;
	desc: string;
	/** What the list offers, in its order. Chosen items that are not among them stand behind them. */
	offered: string[];
	/** With it, the list ends with a field for items of one's own. */
	own?: {
		placeholder: string;
		/** What is wrong with a text of items, or `null`. */
		check: (text: string) => string | null;
	};
	visible?: () => boolean;
}

export class SettingsTab extends PluginSettingTab {
	private showsSnippets = false;
	/** The lists that are unfolded. Like the text of snippets.js, none is when Obsidian starts. */
	private readonly openLists = new Set<ListKey>();
	/** The groups that are folded, by their headings. They stay folded when Obsidian restarts. */
	private readonly foldedGroups: Set<string>;
	/** The arrow in the heading of each group that can be folded. */
	private readonly foldArrows = new Map<string, ExtraButtonComponent>();
	/** The row that each of those groups shows in place of its own while it is folded. */
	private readonly foldRows = new Map<string, HTMLElement>();
	/** The button that folds all of those groups, or unfolds them when none is left to fold. */
	private foldAllButton: ButtonComponent | null = null;
	/** The field below each list that adds an entry to it. */
	private readonly addFields = new Map<string, HTMLInputElement>();
	/** Where snippets.js is shown: one element for every drawing of the screen, so that its text stays as it is. */
	private snippetsEl: HTMLElement | null = null;

	constructor(app: App, private readonly owner: SettingsOwner) {
		super(app, owner);
		// Only a list of texts is read: what is kept there can be anything.
		const kept: unknown = app.loadLocalStorage(FOLDED);
		const headings = Array.isArray(kept) ? kept.filter((item): item is string => typeof item === 'string') : [];
		this.foldedGroups = new Set(headings);
	}

	getSettingDefinitions(): SettingDefinitionItem<ControlKey>[] {
		const { settings, formulaNames, customNames } = this.owner;
		const notes = formulaNames.filter(({ group }) => group === 'env.annotations').map(({ name }) => name);
		const isName = (word: string): boolean => formulaNames.some(({ name }) => name === word);
		const hasGap = (): boolean => this.owner.settings.rowGap;
		// Whether an entry repeats another one depends on the whole list.
		const checkLabelSizes: (() => void)[] = [];
		const checkColors: (() => void)[] = [];
		const groups: SettingDefinitionItem<ControlKey>[] = [
			{
				type: 'group',
				...this.headingOf('LaTeX Conventions', ['casesComma', 'noteWords', 'annotationPrefix', 'leadingSymbols']),
				items: [
					{
						name: 'Comma in Cases',
						desc: 'Shift+Enter ends each row of cases with a comma.',
						control: { type: 'toggle', key: 'casesComma' },
					},
					...this.pickList({
						key: 'noteWords',
						name: 'Words for Notes',
						desc: 'Typing a chosen word such as where gives \\text{where }. If none is chosen, no words are used.',
						// A name of snippets.js goes first, so a word like it would do nothing.
						offered: NOTE_WORDS.filter((word) => !isName(word)),
						own: { placeholder: 'Add a word', check: (words) => checkNoteWords(words, isName) },
					}),
					{
						name: 'Column for Notes',
						desc: `Puts && (align and its variants), & (cases) or \\qquad (elsewhere) before ${listOf([...notes, 'the words above'])}.`,
						control: { type: 'toggle', key: 'annotationPrefix' },
					},
					...this.pickList({
						key: 'leadingSymbols',
						name: 'Leading Symbols',
						desc: 'At the start of a row in align, a chosen symbol gets \\;& behind it, as in \\Rightarrow\\;&. The list holds the relation symbols that snippets.js has names for. If none is chosen, no symbols are used.',
						offered: relationsOf(formulaNames),
					}),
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
						desc: 'A length such as 0.5em or 6pt.',
						control: { type: 'text', key: 'rowGapSize', validate: (value) => checkRowGapSize(value) ?? undefined },
						visible: hasGap,
					},
					...this.pickList({
						key: 'rowGapEnvironments',
						name: 'Environments',
						desc: 'The rows of the chosen environments get the gap. Each includes its * version. If none is chosen, no gap is shown.',
						offered: ENVIRONMENTS,
						visible: hasGap,
					}),
				],
			},
			{
				type: 'list',
				...this.headingOf('Label Size of Braces and Arrows', ['labelSizes']),
				items: [
					...settings.labelSizes.map((labelSize, index) => ({
						id: `label-size-${index}`,
						name: exampleOf(labelSize.command),
						searchable: false,
						render: (setting: Setting) => this.renderLabelSize(setting, labelSize, index, checkLabelSizes),
					})),
					{
						id: 'label-size-add',
						name: '',
						searchable: false,
						render: (setting: Setting) =>
							this.renderAdd(setting, 'Add a command', 'labelSizes', (text) => ({ command: text.replace(/^\\/, ''), size: 'large' }), checkLabelSize),
					},
				],
				// No `onDelete`, which would put a button on the last row too. Each entry has its own.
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
					{
						id: 'color-add',
						name: '',
						searchable: false,
						render: (setting: Setting) => this.renderAdd(setting, 'Add a color', 'palette', (text) => ({ name: text, color: '' }), checkPaletteColor),
					},
				],
				// No `onDelete`, which would put a button on the description too. Each colour has its own.
			},
			{
				type: 'group',
				...this.headingOf('Block Formulas', ['blockSize', 'blockScroll']),
				items: [
					{
						name: 'Size',
						desc: 'Size of block formulas relative to the text. 1 is the same size as the text.',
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
						desc: 'Uses the names in the custom group of snippets.js and their styles in custom.css. A name turned off below keeps its style.',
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
				...this.headingOf('Equation Citations', [
					'headingLevels',
					'firstHeadingNumber',
					'citationColor',
					'otherColor',
					'missingColor',
					'flashColor',
					'listWidth',
					'listHeight',
				]),
				items: [
					{
						name: 'Number by Headings',
						desc: 'An equation number starts with the numbers of the headings around the equation. Choose how many levels of headings are used: with two, a number looks like 1.2.3. If turned off, equations are counted straight through the note: 1, 2, 3.',
						control: {
							type: 'dropdown',
							key: 'headingLevels',
							options: Object.fromEntries(HEADING_LEVELS.map((levels) => [levels, levelsText(levels)])),
						},
					},
					{
						name: "Start From the First Heading's Number",
						desc: 'If the first heading of the note starts with a number and a period, as in # 0. Basics, the headings are counted from that number. If turned off, they are counted from 1.',
						control: { type: 'toggle', key: 'firstHeadingNumber' },
						visible: (): boolean => this.owner.settings.headingLevels !== '0',
					},
					{
						name: 'Color',
						desc: 'Color of a citation such as Eq. 1.1. Write a name from the Color Palette or a CSS color such as #1e90ff. If empty, the accent color of Obsidian is used.',
						render: (setting: Setting) => this.renderOwnColor(setting, 'citationColor', 'Accent', '--color-accent'),
					},
					{
						name: 'Color of Other Notes',
						desc: 'Color of the numbers in a citation that belong to formulas of another note.',
						render: (setting: Setting) => this.renderOwnColor(setting, 'otherColor', OTHER_DEFAULT),
					},
					{
						name: 'Color of Missing Numbers',
						desc: 'Color of the ??? that a citation shows for a number that no equation has. If empty, the error color of Obsidian is used.',
						render: (setting: Setting) => this.renderOwnColor(setting, 'missingColor', 'Error', '--text-error'),
					},
					{
						name: 'Highlight Color',
						desc: 'Color in which a formula lights up when you jump to it from a citation. It is drawn translucent.',
						render: (setting: Setting) => this.renderOwnColor(setting, 'flashColor', FLASH_DEFAULT),
					},
					{
						name: 'List Width',
						desc: 'Width of the list that completes a number, in pixels. A formula that does not fit can be scrolled. If empty, the list is as wide as its formulas.',
						control: { type: 'text', key: 'listWidth', placeholder: 'Fit', validate: (value) => checkListSize(value) ?? undefined },
					},
					{
						name: 'List Height',
						desc: 'Maximum height of that list, in pixels. A longer list can be scrolled. If empty, Obsidian sets the height.',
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
						desc: 'Shows the result of a block formula below its source while you edit it in a quote. If turned off, only the source is shown, as Obsidian always does in callouts.',
						control: { type: 'toggle', key: 'quoteResult' },
					},
					{
						name: 'Show the Place of the Cursor in the Status Bar',
						desc: 'Shows how the plugin reads the formula around the cursor. Useful for tracking down mistakes of the plugin.',
						control: { type: 'toggle', key: 'statusBar' },
					},
				],
			},
			{
				type: 'group',
				heading: 'Snippets',
				cls: GROUP,
				items: [
					{
						name: 'View Snippets',
						desc: 'Shows snippets.js below. It cannot be changed here.',
						control: { type: 'toggle', key: VIEW },
					},
					{
						name: 'snippets.js',
						render: (setting: Setting) => this.renderSnippets(setting),
						visible: (): boolean => this.showsSnippets,
					},
				],
			},
			{
				type: 'group',
				heading: 'All Settings',
				cls: GROUP,
				items: [
					{
						name: 'Fold or Unfold All',
						desc: 'Folds every group that has an arrow. If all are folded, unfolds them.',
						render: (setting: Setting) => {
							setting.addButton((button) => {
								this.foldAllButton = button.onClick(() => this.foldAll());
								this.showFoldAll();
							});
						},
					},
					{
						name: 'Reset to Defaults',
						desc: 'Resets all settings above to their defaults. snippets.js is not changed.',
						render: (setting: Setting) => {
							setting.addButton((button) => button.setButtonText('Reset').onClick(() => this.confirmReset()));
						},
					},
				],
			},
		];
		return groups.map((group) => this.foldable(group));
	}

	getControlValue(key: string): unknown {
		if (key === VIEW) return this.showsSnippets;
		if (key.startsWith(CUSTOM)) {
			return !namesIn(key).some((name) => this.owner.settings.customOff.includes(name));
		}
		return this.owner.settings[key as keyof Settings];
	}

	async setControlValue(key: string, value: unknown): Promise<void> {
		if (key === VIEW) {
			this.showsSnippets = value === true;
			if (this.showsSnippets) await this.fillSnippets();
		} else if (key.startsWith(CUSTOM)) {
			const names = namesIn(key);
			const others = this.owner.settings.customOff.filter((other) => !names.includes(other));
			await this.owner.changeSettings({ customOff: value ? others : [...others, ...names] });
		} else {
			await this.owner.changeSettings({ [key]: value });
		}
		this.refreshDomState();
	}

	/** A row that is nothing but the text of snippets.js. */
	private renderSnippets(setting: Setting): void {
		setting.settingEl.addClass(SNIPPETS);
		this.snippetsEl ??= setting.settingEl.createEl('pre', { cls: SNIPPET_TEXT });
		// Not put in again where it is: its text would be scrolled back to the top.
		if (this.snippetsEl.parentElement !== setting.settingEl) setting.settingEl.append(this.snippetsEl);
		if (this.showsSnippets) void this.fillSnippets();
	}

	/** Reads the file each time, so that it is shown as it is now. */
	private async fillSnippets(): Promise<void> {
		const text = await this.owner.readSnippetsFile();
		this.snippetsEl?.setText(text);
	}

	/**
	 * A setting whose items are chosen from a list, in two rows: the row of the setting, which tells
	 * how many items are chosen, and below it the list, which a click on the row unfolds and which
	 * ends with the chosen items. Each click in the list is saved at once. The chosen items are
	 * shown and saved in the order of the list, whenever they were chosen. Obsidian has no control
	 * that chooses several items.
	 */
	private pickList({ key, name, desc, offered, own, visible = () => true }: PickList): SettingDefinition<ControlKey>[] {
		const chosen = (): string[] => [...new Set(readWords(this.owner.settings[key]))];
		// The row of the setting fills this in for a click in the list.
		let showCount = (): void => {};
		const choose = (items: string[]): void => {
			void this.owner.changeSettings({ [key]: items.join(' ') });
			showCount();
		};
		return [
			{
				name,
				desc,
				visible,
				render: (setting: Setting) => {
					setting.settingEl.addClass(PICK);
					const countEl = ownPart(setting, 'span', COUNT);
					setting.controlEl.prepend(countEl);
					showCount = (): void => {
						const count = chosen().length;
						countEl.setText(count === 0 ? 'None' : `${count} chosen`);
						setting.setErrorMessage(own?.check(this.owner.settings[key]) ?? null);
					};
					showCount();
					setting.addExtraButton((arrow) => {
						const showArrow = (): void => {
							const isOpen = this.openLists.has(key);
							arrow.setIcon(isOpen ? 'chevron-up' : 'chevron-down').setTooltip(isOpen ? 'Hide the list' : 'Show the list');
						};
						showArrow();
						// Set and not added, because a row that is drawn again is the same element.
						setting.settingEl.onclick = (): void => {
							if (!this.openLists.delete(key)) this.openLists.add(key);
							showArrow();
							this.refreshDomState();
						};
					});
				},
			},
			{
				name: `${name}: list`,
				searchable: false,
				visible: () => visible() && this.openLists.has(key),
				render: (setting: Setting) => this.renderChoices(setting, offered, chosen(), choose, own),
			},
		];
	}

	/**
	 * A row that is nothing but a list: a checkbox for each item, with `own` a field for more, and
	 * at the end the chosen items. The checkboxes tell what is chosen and in which order: the chosen
	 * items are those that are checked, from the first checkbox to the last.
	 *
	 * @param offered The items to choose from, in the order of their checkboxes.
	 * @param chosen The chosen items when the row is drawn. One that is not offered gets a checkbox behind the others.
	 * @param choose Takes the chosen items after a click.
	 */
	private renderChoices(
		setting: Setting,
		offered: string[],
		chosen: string[],
		choose: (items: string[]) => void,
		own: PickList['own'],
	): void {
		setting.settingEl.addClass(CHOICES);
		const box = ownPart(setting, 'div', CHOICE_BOX);
		const list = box.createDiv(CHOICE_LIST);
		const chosenEl = box.createDiv(CHOSEN);
		const checkboxes = new Map<string, HTMLInputElement>();
		const checked = (): string[] => [...checkboxes].filter(([, checkbox]) => checkbox.checked).map(([item]) => item);
		const showChosen = (): void => {
			chosenEl.empty();
			for (const item of checked()) chosenEl.createSpan({ text: item });
		};
		const chooseChecked = (): void => {
			choose(checked());
			showChosen();
		};
		const offer = (item: string): HTMLInputElement => {
			const label = list.createEl('label');
			const checkbox = label.createEl('input', { type: 'checkbox' });
			label.createSpan({ text: item });
			checkbox.addEventListener('change', chooseChecked);
			checkboxes.set(item, checkbox);
			return checkbox;
		};
		for (const item of new Set([...offered, ...chosen])) offer(item).checked = chosen.includes(item);
		showChosen();
		if (!own) return;

		addField(box, own.placeholder, (typed) => {
			const added = [...new Set(readWords(typed))];
			const error = own.check(added.join(' '));
			if (error !== null) return error;
			const fresh = added.filter((item) => !checkboxes.get(item)?.checked);
			for (const item of fresh) (checkboxes.get(item) ?? offer(item)).checked = true;
			if (fresh.length > 0) chooseChecked();
			return null;
		});
		// The chosen items stay at the end of the row, behind the field.
		box.append(chosenEl);
	}

	/**
	 * The last row of a list: a field for a new entry and a button that adds it, as below the list
	 * of Words for Notes.
	 *
	 * @param entryOf The entry that the typed text names.
	 * @param check What is wrong with an entry of the list, or `null`.
	 */
	private renderAdd<K extends 'labelSizes' | 'palette'>(
		setting: Setting,
		placeholder: string,
		key: K,
		entryOf: (text: string) => Settings[K][number],
		check: (list: Settings[K], index: number) => string | null,
	): void {
		setting.settingEl.addClass(CHOICES);
		const field = addField(ownPart(setting, 'div', CHOICE_BOX), placeholder, (typed) => {
			const text = typed.trim();
			if (text === '') return null;
			const list = [...this.owner.settings[key], entryOf(text)] as Settings[K];
			const error = check(list, list.length - 1);
			if (error !== null) return error;
			this.setList(key, list);
			// The screen is drawn again, with a new field: the next entry can be typed right away.
			this.addFields.get(key)?.focus();
			return null;
		});
		this.addFields.set(key, field);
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
		setting.addExtraButton((button) =>
			button
				.setIcon('trash-2')
				.setTooltip('Delete')
				.onClick(() => this.setList('labelSizes', without(this.owner.settings.labelSizes, index))),
		);
	}

	/** One row: the name in notes and the colour that is shown for it. */
	private renderColor(setting: Setting, { name, color }: PaletteColor, index: number, checks: (() => void)[]): void {
		const current = { name, color };
		const errorOf = (): string | null => checkPaletteColor(this.owner.settings.palette, index) ?? checkCssColor(current.color);
		// A name of the default palette keeps its default colour while the field is empty, which shows it dimmed.
		// A row with an error is not in use, and shows no colour.
		const shown = (): string => (errorOf() === null ? current.color || defaultColorOf(current.name) : '');
		const check = (): void => {
			setting.setName(current.name || 'Color').setErrorMessage(errorOf());
			setting.nameEl.style.color = shown();
		};
		const change = (part: Partial<PaletteColor>): void => {
			Object.assign(current, part);
			void this.owner.changeSettings({ palette: replaced(this.owner.settings.palette, index, current) });
			for (const checkRow of checks) checkRow();
		};
		check();
		checks.push(check);
		// Follows what is typed, without telling the picker's listener, which would write it into the field.
		let follow = (): void => {};
		setting.addText((text) =>
			text.setValue(name).onChange((value) => {
				change({ name: value.trim() });
				follow();
			}),
		);
		setting.addText((text) => {
			let isTyping = false;
			setting.addColorPicker((picker) => {
				follow = (): void => {
					text.setPlaceholder(defaultColorOf(current.name));
					isTyping = true;
					picker.setValue(toHex(shown()));
					isTyping = false;
				};
				picker.setValue(toHex(shown())).onChange((value) => {
					if (isTyping) return;
					text.setValue(value);
					change({ color: value });
				});
				text
					.setPlaceholder(defaultColorOf(name))
					.setValue(color)
					.onChange((value) => {
						change({ color: value.trim() });
						follow();
					});
				fillOnTab(
					text,
					() => defaultColorOf(current.name),
					(fill) => {
						change({ color: fill });
						follow();
					},
				);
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
	 * One row: a colour of the plugin's own, which may be left empty.
	 *
	 * @param empty What the empty field shows dimmed: the default colour, which Tab writes into the
	 *   field, or with `variable` a word for the colour of Obsidian that is used then.
	 * @param variable The variable of Obsidian that holds the colour of the empty field.
	 */
	private renderOwnColor(
		setting: Setting,
		key: 'citationColor' | 'otherColor' | 'missingColor' | 'flashColor',
		empty: string,
		variable?: string,
	): void {
		const colors = colorsOf(this.owner.settings.palette);
		const read = (color: string): string => colorOf(color, colors, isCssColor);
		/** What the colour picker shows for it: the colour that is used, which for a wrong one is that of the empty field. */
		const hexOf = (color: string): string => toHex(read(color) || (variable ? `var(${variable})` : read(empty)));
		const check = (color: string): void => {
			setting.setErrorMessage(color === '' || read(color) !== '' ? null : `${color} is not a CSS color.`);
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
					.setPlaceholder(empty)
					.setValue(color)
					.onChange((value) => {
						change(value.trim());
						isTyping = true;
						picker.setValue(hexOf(value.trim()));
						isTyping = false;
					});
				if (!variable) fillOnTab(text, () => empty, change);
			});
		});
	}

	/** The heading of a group, with a button that puts the settings of the group back to their defaults at once. */
	private headingOf(
		heading: string,
		keys: (keyof Settings)[],
	): { heading: string; cls: string; extraButtons: ((button: ExtraButtonComponent) => unknown)[] } {
		const reset = (button: ExtraButtonComponent): unknown =>
			button
				.setIcon('rotate-ccw')
				.setTooltip('Reset to defaults')
				.onClick(() => this.reset(heading, keys));
		return { heading, cls: GROUP, extraButtons: [reset] };
	}

	/**
	 * Gives a group with settings, which is one with a reset in its heading, an arrow that folds it.
	 * A folded group shows nothing but its heading. A group stays as it is, folded or not, when
	 * Obsidian restarts and when settings are reset.
	 *
	 * Obsidian hides a group that shows no row, heading and all, unless it is a list. So a folded
	 * group shows one row in place of its own, and that row is not drawn (styles.css).
	 */
	private foldable(group: SettingDefinitionItem<ControlKey>): SettingDefinitionItem<ControlKey> {
		if (!('extraButtons' in group) || !group.extraButtons || group.heading === undefined) return group;
		const { heading, extraButtons, items = [] } = group;
		const isFolded = (): boolean => this.foldedGroups.has(heading);
		const arrow = (button: ExtraButtonComponent): unknown => {
			this.foldArrows.set(heading, button);
			this.showFold(heading);
			return button.onClick(() => {
				this.setFolded([heading], !isFolded());
				this.refreshDomState();
			});
		};
		const foldRow: SettingGroupItem<ControlKey> = {
			id: 'folded',
			name: '',
			searchable: false,
			visible: isFolded,
			render: (setting) => {
				setting.settingEl.addClass(FOLD_ROW);
				this.foldRows.set(heading, setting.settingEl);
				this.showFold(heading);
			},
		};
		const rows: SettingGroupItem<ControlKey>[] = items.map((item) => ({ ...item, visible: () => !isFolded() && isShown(item) }));
		return { ...group, extraButtons: [...extraButtons, arrow], items: [...rows, foldRow] };
	}

	/** Folds groups or unfolds them, and has Obsidian keep which groups are folded. */
	private setFolded(headings: string[], isFolded: boolean): void {
		for (const heading of headings) {
			if (isFolded) this.foldedGroups.add(heading);
			else this.foldedGroups.delete(heading);
		}
		this.app.saveLocalStorage(FOLDED, this.foldedGroups.size > 0 ? [...this.foldedGroups] : null);
		for (const heading of headings) this.showFold(heading);
	}

	/** Folds every group that has an arrow, or unfolds them all when none is left to fold. */
	private foldAll(): void {
		this.setFolded([...this.foldArrows.keys()], !this.isAllFolded());
		this.refreshDomState();
	}

	private isAllFolded(): boolean {
		return [...this.foldArrows.keys()].every((heading) => this.foldedGroups.has(heading));
	}

	/** Turns the arrow of a group to what the group is now, and marks its row while the group is folded. */
	private showFold(heading: string): void {
		const isFolded = this.foldedGroups.has(heading);
		this.foldArrows
			.get(heading)
			?.setIcon(isFolded ? 'chevron-down' : 'chevron-up')
			.setTooltip(isFolded ? 'Show the settings' : 'Hide the settings');
		this.foldRows.get(heading)?.toggleClass(IS_FOLDED, isFolded);
		this.showFoldAll();
	}

	/** Has the button for all groups tell what it does now. */
	private showFoldAll(): void {
		this.foldAllButton?.setButtonText(this.isAllFolded() ? 'Unfold All' : 'Fold All');
	}

	/** Asks first, because the lists that were typed in are lost. */
	private confirmReset(): void {
		new ConfirmationModal(this.app)
			.setTitle('Reset to defaults?')
			.setContent('Your colors, label sizes, environments and words for notes are replaced by the defaults. This cannot be undone.')
			.addButton((button) => button.setButtonText('Reset').setDestructive().onClick(() => this.reset('all settings')))
			.addCancelButton()
			.open();
	}

	/**
	 * Puts settings back and says so, because settings that are at their defaults show no change.
	 * A reset of all settings also puts the screen back: the lists are folded and the switch that
	 * shows snippets.js goes off. The reset of a group leaves the screen as it is. No reset folds or
	 * unfolds a group.
	 *
	 * @param name What is put back, as the notice names it.
	 * @param keys The settings to put back. Without them, all.
	 */
	private reset(name: string, keys?: (keyof Settings)[]): void {
		const defaults = readSettings(null);
		void this.owner.changeSettings(keys ? Object.fromEntries(keys.map((key) => [key, defaults[key]])) : defaults);
		if (!keys) {
			this.showsSnippets = false;
			this.openLists.clear();
		}
		this.update();
		new Notice(`Reset ${name} to defaults.`);
	}

	private setList<K extends 'labelSizes' | 'palette'>(key: K, list: Settings[K]): void {
		void this.owner.changeSettings({ [key]: list });
		this.update();
	}
}

/**
 * A field with an Add button behind it, and below them what is wrong with what was typed. The
 * button and Enter add, and what is added leaves the field.
 *
 * @param add Adds what is typed. Returns what is wrong with it, or `null`.
 * @returns The field.
 */
function addField(parent: HTMLElement, placeholder: string, add: (typed: string) => string | null): HTMLInputElement {
	const line = parent.createDiv(CHOICE_OWN);
	const field = line.createEl('input', { type: 'text', placeholder });
	const button = line.createEl('button', { text: 'Add' });
	const errorEl = parent.createDiv(CHOICE_ERROR);
	const addTyped = (): void => {
		const error = add(field.value);
		errorEl.setText(error ?? '');
		if (error === null) field.value = '';
	};
	button.addEventListener('click', addTyped);
	field.addEventListener('input', () => errorEl.setText(''));
	field.addEventListener('keydown', (event) => {
		// Enter may also end the composition of a letter, as in Korean.
		if (event.key === 'Enter' && !event.isComposing) addTyped();
	});
	return field;
}

/** Whether a definition shows its row. */
function isShown({ visible = true }: { visible?: boolean | (() => boolean) }): boolean {
	return typeof visible === 'function' ? visible() : visible;
}

/**
 * A part of a row that the plugin draws itself, at the end of what Obsidian draws there. When the
 * screen is drawn again, Obsidian keeps the element of a row and removes only its controls, so the
 * part that the drawing before left in the row is removed here.
 *
 * @param cls The class of the part, which no other part of the row has.
 */
function ownPart<K extends keyof HTMLElementTagNameMap>(setting: Setting, tag: K, cls: string): HTMLElementTagNameMap[K] {
	for (const old of Array.from(setting.settingEl.getElementsByClassName(cls))) old.remove();
	return setting.settingEl.createEl(tag, { cls });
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

/** What the list of heading levels shows for one of them. */
function levelsText(levels: HeadingLevels): string {
	if (levels === '0') return 'Off';
	return levels === '1' ? '1 level' : `${levels} levels`;
}

/** Shows where the label of a command stands. */
function exampleOf(command: string): string {
	if (!hasLabel(command)) return 'Command';
	if (command === 'overbrace') return '\\overbrace{ }^{label}';
	return command === 'underbrace' ? '\\underbrace{ }_{label}' : `\\${command}[label]{label}`;
}

/** Tab in the empty field writes the dimmed default into it. The next Tab leaves the field as always. */
function fillOnTab(text: TextComponent, fillOf: () => string, filled: (fill: string) => void): void {
	text.inputEl.addEventListener('keydown', (event) => {
		const fill = fillOf();
		if (event.key !== 'Tab' || event.shiftKey || text.getValue() !== '' || fill === '') return;
		event.preventDefault();
		text.setValue(fill);
		filled(fill);
	});
}

/** Whether the browser knows the colour. It knows no names such as `limgreen`. */
export function isCssColor(color: string): boolean {
	return CSS.supports('color', color);
}

function checkCssColor(color: string): string | null {
	return color === '' || isCssColor(color) ? null : `${color} is not a CSS color.`;
}

/** What the colour picker can show: the colour as it is drawn, without its transparency. Black for no colour. */
function toHex(color: string): string {
	// An element of the page knows the variables of the theme. Mixed with itself, a colour in any
	// notation comes back as `color(srgb 1 0.8 0 / 0.4)`.
	const probe = document.createElement('span');
	probe.style.color = `color-mix(in srgb, ${color}, ${color})`;
	document.body.append(probe);
	const parts = /^color\(srgb (\S+) (\S+) ([^\s)]+)/.exec(getComputedStyle(probe).color)?.slice(1) ?? [];
	probe.remove();
	const part = (index: number): number => Math.round(Math.min(1, Math.max(0, Number(parts[index]) || 0)) * 255);
	return `#${[0, 1, 2].map((index) => part(index).toString(16).padStart(2, '0')).join('')}`;
}
