import type { Plugin } from 'obsidian';

/** The path of a file next to main.js, such as snippets.js. */
export function pathInPluginFolder({ app, manifest: { dir, id } }: Plugin, fileName: string): string {
	return `${dir ?? `${app.vault.configDir}/plugins/${id}`}/${fileName}`;
}
