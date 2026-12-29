/** Loads snippets.js from the plugin folder and reports mistakes in it. */
import { Notice, type Plugin } from 'obsidian';
import { parseSnippetFile, SnippetSyntaxError } from '../core/snippets/parse';
import { buildTables, type NameTables, type TableOptions } from '../core/snippets/table';
import { validateSnippets, type Issue, type SnippetData } from '../core/snippets/validate';
import { pathInPluginFolder } from './plugin-folder';

const FILE_NAME = 'snippets.js';
const MAX_ISSUES_SHOWN = 5;
const ISSUE_NOTICE_MS = 15_000;

export class SnippetsFile {
	/** The last version of the file without mistakes. */
	data: SnippetData | null = null;
	/** The names of that version, ready for lookup. */
	names: NameTables | null = null;
	private lastModified: number | null = null;

	constructor(private readonly plugin: Plugin, private readonly getOptions: () => TableOptions) {}

	/** Reads the file if it changed since the last time. */
	async reloadIfChanged(): Promise<void> {
		const stat = await this.plugin.app.vault.adapter.stat(this.path());
		if (stat && stat.mtime !== this.lastModified) await this.reload();
	}

	async reload(): Promise<void> {
		const adapter = this.plugin.app.vault.adapter;
		const path = this.path();
		const stat = await adapter.stat(path);
		if (!stat) {
			this.show(`${FILE_NAME} not found.\nLooked in: ${path}`);
			return;
		}
		this.lastModified = stat.mtime;

		const { data, issues } = readSnippets(await adapter.read(path));
		if (issues.length > 0) {
			this.show(describeIssues(issues, this.data !== null));
			return;
		}
		this.data = data;
		this.rebuild();
		new Notice(`Loaded ${data?.entries.length ?? 0} names from ${FILE_NAME}.`);
	}

	/** The text of the file as it is now, or `null` if it is not there. */
	async read(): Promise<string | null> {
		const adapter = this.plugin.app.vault.adapter;
		const path = this.path();
		return (await adapter.stat(path)) ? adapter.read(path) : null;
	}

	/** Makes the names again, after the options changed. */
	rebuild(): void {
		this.names = this.data && buildTables(this.data, this.getOptions());
	}

	private path(): string {
		return pathInPluginFolder(this.plugin, FILE_NAME);
	}

	private show(message: string): void {
		new Notice(message, ISSUE_NOTICE_MS);
		console.warn(`[${this.plugin.manifest.id}] ${message}`);
	}
}

function readSnippets(text: string): { data: SnippetData | null; issues: Issue[] } {
	try {
		return validateSnippets(parseSnippetFile(text));
	} catch (error) {
		if (!(error instanceof SnippetSyntaxError)) throw error;
		return { data: null, issues: [{ line: error.line, path: '', message: error.message }] };
	}
}

function describeIssues(issues: Issue[], hasPrevious: boolean): string {
	const lines = issues
		.slice(0, MAX_ISSUES_SHOWN)
		.map(({ line, path, message }) => `Line ${line}${path ? ` (${path})` : ''}: ${message}`);
	if (issues.length > MAX_ISSUES_SHOWN) lines.push(`... and ${issues.length - MAX_ISSUES_SHOWN} more`);
	const outcome = hasPrevious ? 'Still using the last valid version.' : 'Snippets are off until it is fixed.';
	return [`${FILE_NAME} has errors. ${outcome}`, ...lines].join('\n');
}
