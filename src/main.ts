import { Plugin } from 'obsidian';

/**
 * Entry point of the LaTeX Toolkit plugin.
 *
 * Feature modules (ported from Latex Suite / Equation Citator) will be
 * registered here. Everything registered through `this.register*` /
 * `this.addCommand` is cleaned up by Obsidian automatically on unload.
 */
export default class LatexToolkitPlugin extends Plugin {
	async onload(): Promise<void> {
		console.debug(`[${this.manifest.id}] loaded v${this.manifest.version}`);
	}

	onunload(): void {
		console.debug(`[${this.manifest.id}] unloaded`);
	}
}
