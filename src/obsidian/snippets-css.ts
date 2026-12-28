/** Puts the rules of snippets.css from the plugin folder into the page. */
import { Notice, type Plugin } from 'obsidian';
import { pathInPluginFolder } from './plugin-folder';

const FILE_NAME = 'snippets.css';

export class SnippetsCss {
	/** Of its own, so that a mistake in the file does not reach the rules of the plugin. */
	private readonly style = document.createElement('style');
	private text = '';
	private isOn = true;
	private lastModified: number | null = null;

	constructor(private readonly plugin: Plugin) {}

	async load(): Promise<void> {
		document.head.append(this.style);
		this.plugin.register(() => this.style.remove());
		if (!(await this.readIfChanged())) new Notice(`${FILE_NAME} not found.\nLooked in: ${this.path()}`);
	}

	async reloadIfChanged(): Promise<void> {
		if (await this.readIfChanged()) new Notice(`Loaded ${FILE_NAME}.`);
	}

	toggle(isOn: boolean): void {
		this.isOn = isOn;
		this.show();
	}

	private show(): void {
		this.style.textContent = this.isOn ? this.text : '';
	}

	/** Returns whether there was something new to read. */
	private async readIfChanged(): Promise<boolean> {
		const adapter = this.plugin.app.vault.adapter;
		const stat = await adapter.stat(this.path());
		if (!stat || stat.mtime === this.lastModified) return false;
		this.lastModified = stat.mtime;
		this.text = await adapter.read(this.path());
		this.show();
		return true;
	}

	private path(): string {
		return pathInPluginFolder(this.plugin, FILE_NAME);
	}
}
