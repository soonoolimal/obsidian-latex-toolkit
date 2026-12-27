/** Loads snippets.js from the plugin folder and reports mistakes in it. */
import { Notice, type Plugin } from 'obsidian';
import { parseSnippetFile, SnippetSyntaxError } from '../core/snippets/parse';
import { validateSnippets, type Issue, type SnippetData } from '../core/snippets/validate';

const FILE_NAME = 'snippets.js';
const MAX_ISSUES_SHOWN = 5;
const ISSUE_NOTICE_MS = 15_000;

export class SnippetsFile {
	/** The last version of the file without mistakes. */
	data: SnippetData | null = null;
	private lastModified: number | null = null;

	constructor(private readonly plugin: Plugin) {}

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
			this.show(`${FILE_NAME} 파일이 없습니다.\n찾은 곳: ${path}`);
			return;
		}
		this.lastModified = stat.mtime;

		const { data, issues } = readSnippets(await adapter.read(path));
		if (issues.length > 0) {
			this.show(describeIssues(issues, this.data !== null));
			return;
		}
		this.data = data;
		new Notice(`${FILE_NAME}에서 이름 ${data?.entries.length ?? 0}개를 읽었습니다.`);
	}

	private path(): string {
		const { dir, id } = this.plugin.manifest;
		return `${dir ?? `${this.plugin.app.vault.configDir}/plugins/${id}`}/${FILE_NAME}`;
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
		.map(({ line, path, message }) => `${line}행${path ? ` ${path}` : ''}: ${message}`);
	if (issues.length > MAX_ISSUES_SHOWN) lines.push(`그 밖에 ${issues.length - MAX_ISSUES_SHOWN}곳`);
	const outcome = hasPrevious ? '고치기 전의 내용을 계속 씁니다.' : '고칠 때까지 snippet을 쓸 수 없습니다.';
	return [`${FILE_NAME}에 고칠 곳이 있습니다. ${outcome}`, ...lines].join('\n');
}
