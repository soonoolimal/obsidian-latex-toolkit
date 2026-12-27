import type { EditorView } from '@codemirror/view';
import { apiVersion, MarkdownView, Notice, Plugin } from 'obsidian';
import { describeNodes, getCursorContext } from './editor/context';
import { displayTest } from './obsidian/display-test';
import { MathJaxHook, redrawNotes } from './obsidian/mathjax';
import { SnippetsFile } from './obsidian/snippets-file';
import { statusBarExtension } from './obsidian/status-bar';

/** Entry point. Only connects the parts; each part lives in its own file. */
export default class LatexToolkitPlugin extends Plugin {
	private readonly snippets = new SnippetsFile(this);
	private readonly mathJax = new MathJaxHook();

	async onload(): Promise<void> {
		this.registerEditorExtension(statusBarExtension(this.addStatusBarItem()));
		this.register(() => {
			const changed = this.mathJax.rendering !== null;
			this.mathJax.remove();
			if (changed) void redrawNotes(this.app);
		});
		this.addCommands();

		this.app.workspace.onLayoutReady(async () => {
			await this.snippets.reload();
			// Coming back from the editor where snippets.js was changed.
			this.registerDomEvent(window, 'focus', () => void this.snippets.reloadIfChanged());

			if (!(await this.mathJax.install())) {
				new Notice('LaTeX Toolkit: MathJax에 연결하지 못했습니다. 진단 정보를 복사해 알려 주십시오.');
			}
		});
	}

	private addCommands(): void {
		this.addCommand({
			id: 'reload-snippets',
			name: 'snippets.js 다시 읽기',
			callback: () => void this.snippets.reload(),
		});
		this.addCommand({
			id: 'toggle-display-test',
			name: '시험: 수식 표시 바꾸기 켜기/끄기',
			callback: () => void this.toggleDisplayTest(),
		});
		this.addCommand({
			id: 'copy-diagnostics',
			name: '진단 정보 복사',
			callback: () => void this.copyDiagnostics(),
		});
	}

	private async toggleDisplayTest(): Promise<void> {
		this.mathJax.rendering = this.mathJax.rendering ? null : displayTest;
		await redrawNotes(this.app);
		new Notice(this.mathJax.rendering ? '수식 표시 시험을 켰습니다.' : '수식 표시 시험을 껐습니다.');
	}

	/** Copies facts about Obsidian's internals. Contains no text of the note. */
	private async copyDiagnostics(): Promise<void> {
		const view = this.app.workspace.getActiveViewOfType(MarkdownView);
		const state = (view?.editor as { cm?: EditorView } | undefined)?.cm?.state;
		const report = {
			obsidian: apiVersion,
			plugin: this.manifest.version,
			mathJax: this.mathJax.describe(),
			names: this.snippets.data?.entries.length ?? null,
			mode: view?.getMode() ?? null,
			cursor: state ? getCursorContext(state) : null,
			nodes: state ? describeNodes(state, state.selection.main.head) : null,
		};
		await navigator.clipboard.writeText(JSON.stringify(report, null, '\t'));
		new Notice('진단 정보를 복사했습니다. 노트의 내용은 들어 있지 않습니다.');
	}
}
