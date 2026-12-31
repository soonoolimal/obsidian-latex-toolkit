import type { Plugin } from 'obsidian';

/** A file next to main.js, such as snippets.js. */
export class PluginFile {
	constructor(private readonly plugin: Plugin, readonly name: string) {}

	get path(): string {
		const { app, manifest } = this.plugin;
		return `${manifest.dir ?? `${app.vault.configDir}/plugins/${manifest.id}`}/${this.name}`;
	}

	/**
	 * The text of the file as it is now. `null` if it is not there or cannot be read, which is told:
	 * the plugin goes on with what it has.
	 *
	 * @param tell Called with what went wrong.
	 * @param mustExist Whether a missing file is told.
	 */
	async read(tell: (message: string) => void, mustExist = true): Promise<string | null> {
		const adapter = this.plugin.app.vault.adapter;
		try {
			if (await adapter.stat(this.path)) return await adapter.read(this.path);
			if (mustExist) tell(`${this.name} not found.\nLooked in: ${this.path}`);
		} catch (error) {
			tell(`${this.name} could not be read.\n${String(error)}`);
		}
		return null;
	}
}
