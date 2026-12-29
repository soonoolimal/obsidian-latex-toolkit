/** Loads snippets.js from the plugin folder and reports mistakes in it. */
import { Notice, type Plugin } from 'obsidian';
import { parseSnippetFile, SnippetSyntaxError } from '../core/snippets/parse';
import { buildTables, type NameTables, type TableOptions } from '../core/snippets/table';
import { validateSnippets, type Issue, type SnippetData } from '../core/snippets/validate';
import { PluginFile } from './plugin-folder';

const FILE_NAME = 'snippets.js';
const MAX_ISSUES_SHOWN = 5;
const ISSUE_NOTICE_MS = 15_000;

export class SnippetsFile {
	/** The last version of the file without mistakes. */
	data: SnippetData | null = null;
	/** The names of that version, ready for lookup. */
	names: NameTables | null = null;
	private readonly file: PluginFile;
	/** The text that was read last, with or without mistakes. */
	private text: string | null = null;

	constructor(private readonly plugin: Plugin, private readonly getOptions: () => TableOptions) {
		this.file = new PluginFile(plugin, FILE_NAME);
	}

	/** Reads the file if it changed since the last time. */
	async reloadIfChanged(): Promise<void> {
		const text = await this.file.read(this.show, false);
		if (text !== null && text !== this.text) this.take(text);
	}

	async reload(): Promise<void> {
		const text = await this.file.read(this.show);
		if (text !== null) this.take(text);
	}

	private take(text: string): void {
		this.text = text;
		const { data, issues } = readSnippets(text);
		if (issues.length > 0) {
			this.show(describeIssues(issues, this.data !== null));
			return;
		}
		this.data = data;
		this.rebuild();
		new Notice(`Loaded ${data?.entries.length ?? 0} names from ${FILE_NAME}.`);
	}

	/** For showing: the text of the file as it is now, or why there is none. */
	async read(): Promise<string> {
		let problem = '';
		const text = await this.file.read((message) => {
			problem = message;
		});
		return text ?? problem;
	}

	/** Makes the names again, after the options changed. */
	rebuild(): void {
		this.names = this.data && buildTables(this.data, this.getOptions());
	}

	private readonly show = (message: string): void => {
		new Notice(message, ISSUE_NOTICE_MS);
		console.warn(`[${this.plugin.manifest.id}] ${message}`);
	};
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
