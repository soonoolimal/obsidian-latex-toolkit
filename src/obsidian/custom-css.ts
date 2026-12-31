/** Puts the rules of custom.css from the plugin folder into the page. */
import { Notice, type Plugin } from 'obsidian';
import { PluginFile } from './plugin-folder';

const FILE_NAME = 'custom.css';

export class CustomCss {
	/** Of its own, so that a mistake in the file does not reach the rules of the plugin. */
	private readonly style = document.createElement('style');
	private readonly file: PluginFile;
	private text = '';
	private isOn = true;

	constructor(private readonly plugin: Plugin) {
		this.file = new PluginFile(plugin, FILE_NAME);
	}

	async load(): Promise<void> {
		document.head.append(this.style);
		this.plugin.register(() => this.style.remove());
		this.text = (await this.file.read(tell)) ?? '';
		this.show();
	}

	/** Reads the file if it changed since the last time. */
	async reloadIfChanged(): Promise<void> {
		const text = await this.file.read(tell, false);
		if (text === null || text === this.text) return;
		this.text = text;
		this.show();
		new Notice(`Loaded ${FILE_NAME}.`);
	}

	toggle(isOn: boolean): void {
		this.isOn = isOn;
		this.show();
	}

	private show(): void {
		this.style.textContent = this.isOn ? this.text : '';
	}
}

function tell(message: string): void {
	new Notice(message);
}
