/**
 * The preview of a citation (docs/features.md 16): while the mouse rests on `Eq. 1.1, 1.3`, a
 * small window shows the formulas that it names. A click on one of them there scrolls to it, and
 * a button then leads back to where the note stood.
 */
import { type App, finishRenderMath, MarkdownView, type Plugin } from 'obsidian';
import { type Candidate, candidates, cited, ENTRY_CLASS } from '../../core/equations/candidates';
import { type CitationMarks, numbersOf, SELECTOR } from './citations';
import { drawEntry } from './entry';

const PREVIEW_CLASS = 'latex-toolkit-preview';
/** For an entry that a click jumps to. */
const LINK_CLASS = 'latex-toolkit-preview-link';
const BACK_CLASS = 'latex-toolkit-back';

/** How long the mouse rests on a citation before its preview opens, in milliseconds. */
const OPEN_DELAY = 300;
/** How long the preview stays once the mouse left, so that the mouse can cross over to it. */
const CLOSE_DELAY = 150;
/** Between the citation and its preview, and between the preview and the edge of the window, in pixels. */
const GAP = 4;

export class CitationPreview {
	/** The citation on which the mouse rests, until its preview is open. */
	private waiting: { citation: Element; timer: number } | null = null;
	private open: { citation: Element; element: HTMLElement } | null = null;
	private closing: number | null = null;
	/** After a jump: the button that leads back, and the note that it belongs to. */
	private back: { view: MarkdownView; path: string | undefined; button: HTMLElement } | null = null;

	constructor(
		private readonly app: App,
		private readonly marks: CitationMarks,
	) {}

	register(plugin: Plugin): void {
		const { workspace } = this.app;
		plugin.registerDomEvent(document, 'mouseover', (event) => this.onOver(event));
		plugin.registerDomEvent(document, 'mouseout', (event) => this.onOut(event));
		// Anything else that is done closes the preview: a click, a key, scrolling the note.
		const leave = (event: Event): void => {
			if (event.target instanceof Node && this.open?.element.contains(event.target)) return;
			this.forget();
			this.close();
		};
		plugin.registerDomEvent(document, 'mousedown', leave, true);
		plugin.registerDomEvent(document, 'keydown', leave, true);
		plugin.registerDomEvent(document, 'scroll', leave, true);

		// The button stays until it is used, the note is typed in, or another note is looked at.
		plugin.registerEvent(
			workspace.on('editor-change', (_editor, info) => {
				if (info === this.back?.view) this.removeBack();
			}),
		);
		plugin.registerEvent(
			workspace.on('active-leaf-change', (leaf) => {
				if (leaf?.view instanceof MarkdownView && leaf.view !== this.back?.view) this.removeBack();
			}),
		);
		plugin.registerEvent(
			workspace.on('file-open', () => {
				if (this.back && this.back.view.file?.path !== this.back.path) this.removeBack();
			}),
		);
		plugin.register(() => {
			this.forget();
			this.close();
			this.removeBack();
		});
	}

	private onOver({ target }: MouseEvent): void {
		if (!(target instanceof Element)) return;
		if (this.open?.element.contains(target)) return this.keep();
		const citation = target.closest(SELECTOR);
		if (!citation) return;
		if (citation === this.open?.citation) return this.keep();
		if (citation === this.waiting?.citation) return;
		this.forget();
		this.waiting = { citation, timer: window.setTimeout(() => void this.show(citation), OPEN_DELAY) };
	}

	private onOut({ relatedTarget }: MouseEvent): void {
		const to = relatedTarget instanceof Node ? relatedTarget : null;
		const { waiting, open } = this;
		if (waiting && !waiting.citation.contains(to)) this.forget();
		if (open && !open.citation.contains(to) && !open.element.contains(to)) {
			this.keep();
			this.closing = window.setTimeout(() => this.close(), CLOSE_DELAY);
		}
	}

	/** No longer waits for the mouse to rest on a citation. */
	private forget(): void {
		window.clearTimeout(this.waiting?.timer);
		this.waiting = null;
	}

	private keep(): void {
		if (this.closing !== null) window.clearTimeout(this.closing);
		this.closing = null;
	}

	private close(): void {
		this.keep();
		this.open?.element.remove();
		this.open = null;
	}

	private async show(citation: Element): Promise<void> {
		const note = citation.isConnected ? await this.marks.noteOf(citation) : null;
		const entries = note ? cited(candidates(note.text), numbersOf(citation)) : [];
		const drawn = await Promise.all(entries.map(drawWhenReady));
		// The mouse may have left meanwhile.
		if (this.waiting?.citation !== citation) return;
		this.waiting = null;
		if (!note || entries.length === 0) return;

		// A formula of an embedded note stands in another note than the tab shows.
		const view = this.marks.viewOf(citation);
		const target = view?.file?.path === note.path ? view : null;
		const element = document.createElement('div');
		element.className = PREVIEW_CLASS;
		element.addEventListener('mousedown', keepFocus);
		for (const [index, entry] of entries.entries()) {
			const item = document.createElement('div');
			item.className = ENTRY_CLASS;
			item.append(...(drawn[index] ?? [entry.tex]));
			if (target) {
				item.classList.add(LINK_CLASS);
				item.addEventListener('click', () => this.jump(target, entry.line));
			}
			element.append(item);
		}
		this.close();
		// Out of sight until MathJax has given the formulas their size.
		element.style.visibility = 'hidden';
		document.body.append(element);
		this.open = { citation, element };
		await finishRenderMath();
		place(element, citation.getBoundingClientRect());
		element.style.visibility = '';
	}

	/** Scrolls to a line of the note. The cursor stays where it is, so that the formula stays drawn. */
	private jump(view: MarkdownView, line: number): void {
		this.close();
		const origin = view.currentMode.getScroll();
		view.currentMode.applyScroll(line);
		this.removeBack();
		const button = document.createElement('button');
		button.className = BACK_CLASS;
		button.textContent = 'Back';
		button.addEventListener('mousedown', keepFocus);
		button.addEventListener('click', () => {
			view.currentMode.applyScroll(origin);
			this.removeBack();
		});
		view.contentEl.append(button);
		this.back = { view, path: view.file?.path, button };
	}

	private removeBack(): void {
		this.back?.button.remove();
		this.back = null;
	}
}

/** A click on the preview or on the button leaves the cursor in the editor. */
function keepFocus(event: MouseEvent): void {
	event.preventDefault();
}

/** MathJax cannot draw a formula while it loads a part of its font, which takes a moment. */
async function drawWhenReady(entry: Candidate): Promise<HTMLElement[] | null> {
	for (let attempt = 0; attempt < 5; attempt++) {
		const parts = drawEntry(entry);
		if (parts) return parts;
		await new Promise((resolve) => window.setTimeout(resolve, 100));
	}
	return null;
}

/**
 * Below the citation and in line with its left end, or above it where the window leaves more room
 * there. Never over the citation: where neither side has the room, the preview is cut to the
 * larger one and can be scrolled.
 */
function place(element: HTMLElement, anchor: DOMRect): void {
	const { width, height } = element.getBoundingClientRect();
	const [roomBelow, roomAbove] = [window.innerHeight - anchor.bottom - 2 * GAP, anchor.top - 2 * GAP];
	const isBelow = height <= roomBelow || roomBelow >= roomAbove;
	const shown = Math.min(height, isBelow ? roomBelow : roomAbove);
	if (shown < height) element.style.maxHeight = `${shown}px`;
	element.style.top = `${isBelow ? anchor.bottom + GAP : anchor.top - GAP - shown}px`;
	element.style.left = `${Math.max(GAP, Math.min(anchor.left, window.innerWidth - width - GAP))}px`;
}
