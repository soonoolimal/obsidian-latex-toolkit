import type { Plugin } from 'obsidian';
import { describe, expect, it } from 'vitest';
import { PluginFile } from '../../src/obsidian/plugin-folder';

/** A plugin whose folder holds the given file, or none. Reading fails with `failure`. Obsidian may not name the folder. */
function pluginWith(text: string | null, failure: { stat?: string; read?: string } = {}, hasFolder = true): Plugin {
	const adapter = {
		stat: async (): Promise<object | null> => {
			if (failure.stat) throw new Error(failure.stat);
			return text === null ? null : { mtime: 1 };
		},
		read: async (): Promise<string> => {
			if (failure.read) throw new Error(failure.read);
			return text ?? '';
		},
	};
	return { app: { vault: { adapter, configDir: '.config' } }, manifest: { id: 'latex-toolkit', dir: hasFolder ? 'vault/plugins/toolkit' : undefined } } as unknown as Plugin;
}

async function read(plugin: Plugin, mustExist?: boolean): Promise<{ text: string | null; told: string[] }> {
	const told: string[] = [];
	const text = await new PluginFile(plugin, 'snippets.js').read((message) => told.push(message), mustExist);
	return { text, told };
}

describe('PluginFile', () => {
	it('stands next to main.js', () => {
		expect(new PluginFile(pluginWith(''), 'snippets.js').path).toBe('vault/plugins/toolkit/snippets.js');
		expect(new PluginFile(pluginWith('', {}, false), 'custom.css').path).toBe('.config/plugins/latex-toolkit/custom.css');
	});

	it('gives the text of the file', async () => {
		expect(await read(pluginWith('export default {};'))).toEqual({ text: 'export default {};', told: [] });
		expect(await read(pluginWith(''))).toEqual({ text: '', told: [] });
	});

	it('tells that the file is missing, unless it may be', async () => {
		expect(await read(pluginWith(null))).toEqual({ text: null, told: ['snippets.js not found.\nLooked in: vault/plugins/toolkit/snippets.js'] });
		expect(await read(pluginWith(null), false)).toEqual({ text: null, told: [] });
	});

	it.each([{ read: 'EBUSY: resource busy or locked' }, { stat: 'EPERM: operation not permitted' }])('tells a file that cannot be read, and goes on: %j', async (failure) => {
		const reason = Object.values(failure)[0];
		const expected = { text: null, told: [`snippets.js could not be read.\nError: ${reason}`] };
		expect(await read(pluginWith('x', failure))).toEqual(expected);
		expect(await read(pluginWith('x', failure), false)).toEqual(expected);
	});
});
