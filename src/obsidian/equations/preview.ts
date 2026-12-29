/**
 * The preview of a citation (docs/features.md 16): while the mouse rests on `Eq. 1.1, 1.3`, a
 * small window shows the formulas that it names. A click on one of them there scrolls to it, where
 * it lights up for a moment, and a button then leads back to where the note stood. For a formula
 * of another note, the click opens that note in reading view, in the same tab or with Ctrl in a new
 * one (docs/features.md 17).
 */
import { type App, finishRenderMath, getLinkpath, MarkdownView, type Plugin, type TFile } from 'obsidian';
import {
	type Candidate,
	candidates,
	cited,
	citedFootnotes,
	ENTRY_CLASS,
	type OtherNote,
} from '../../core/equations/candidates';
import { FLASH_CLASS, footnoteLinks } from '../../core/equations/citations';
import { tagLabels } from '../../core/equations/tags';
import { readNoteFile } from '../note-file';
import { type CitationMarks, numbersOf, SELECTOR } from './citations';
import { drawEntry } from './entry';

const PREVIEW_CLASS = 'latex-toolkit-preview';
/** For an entry that a click jumps to. */
const LINK_CLASS = 'latex-toolkit-preview-link';
const BACK_CLASS = 'latex-toolkit-back';
/** Holds the numbers of a block formula that MathJax drew, so that a jump finds it. */
const TAGS = 'data-tags';

/** How long the mouse rests on a citation before its preview opens, in milliseconds. */
const OPEN_DELAY = 300;
/** How long the preview stays once the mouse left, so that the mouse can cross over to it. */
const CLOSE_DELAY = 150;
/** Between the citation and its preview, and between the preview and the edge of the window, in pixels. */
const GAP = 4;
/** How often a jump looks for its formula, which Obsidian may draw only after scrolling, and how long it waits in between. */
const LOOKS = 20;
const LOOK_DELAY = 50;

/** Notes the numbers of a block formula on what MathJax drew of it. */
export function markFormula(drawn: HTMLElement, tex: string, isBlock: boolean): void {
	const labels = isBlock ? tagLabels(tex).filter((label) => label !== '') : [];
	if (labels.length > 0) drawn.setAttribute(TAGS, JSON.stringify(labels));
}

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
			// A click in the preview may come with one of these held down.
			if (event instanceof KeyboardEvent && ['Control', 'Meta', 'Shift', 'Alt'].includes(event.key)) return;
			this.forget();
			this.close();
		};
		plugin.registerDomEvent(document, 'mousedown', leave, true);
		plugin.registerDomEvent(document, 'keydown', leave, true);
		plugin.registerDomEvent(document, 'scroll', leave, true);

		// The button stays until it is used, Escape is pressed, the note is typed in, or another note is looked at.
		plugin.registerDomEvent(window, 'keydown', (event) => event.key === 'Escape' && this.removeBack(), true);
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
		const numbers = numbersOf(citation);
		const others = note ? await this.othersOf(note, citedFootnotes(numbers)) : [];
		const entries = note ? cited(candidates(note.text), numbers, others.map((other) => other.note)) : [];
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
			const other = others.find((each) => each.note.footnote === entry.from?.footnote)?.file;
			if (other && view) {
				item.classList.add(LINK_CLASS);
				item.addEventListener('click', (event) => void this.jumpToNote(view, other, entry, event.ctrlKey || event.metaKey));
			} else if (!entry.from && target) {
				item.classList.add(LINK_CLASS);
				item.addEventListener('click', () => this.jump(target, entry));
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

	/** The notes that footnotes of a note name, with their formulas. A footnote that names no note is left out. */
	private othersOf(note: { path: string; text: string }, footnotes: readonly string[]): Promise<{ note: OtherNote; file: TFile }[]> {
		const links = footnotes.length > 0 ? footnoteLinks(note.text) : new Map<string, string>();
		const files = footnotes.flatMap((footnote) => {
			const link = links.get(footnote);
			const file = link === undefined ? null : this.app.metadataCache.getFirstLinkpathDest(getLinkpath(link), note.path);
			return file ? [{ footnote, file }] : [];
		});
		return Promise.all(
			files.map(async ({ footnote, file }) => {
				const all = candidates(await readNoteFile(this.app, file));
				return { file, note: { footnote, title: file.basename, candidates: all } };
			}),
		);
	}

	/** Scrolls to a formula of the note. The cursor stays where it is, so that the formula stays drawn. */
	private jump(view: MarkdownView, entry: Candidate): void {
		this.close();
		const origin = view.currentMode.getScroll();
		scrollTo(view, entry);
		this.offerBack(view, () => view.currentMode.applyScroll(origin));
	}

	/**
	 * Opens another note at a formula, in reading view. The button then leads back to where the jump
	 * started: in the same tab to the note, its mode and its place, from a new tab to the tab that
	 * was left, which stands as it stood.
	 */
	private async jumpToNote(view: MarkdownView, file: TFile, entry: Candidate, isNewTab: boolean): Promise<void> {
		if (!isNewTab && file.path === view.file?.path) return this.jump(view, entry);
		this.close();
		const { workspace } = this.app;
		const origin = { leaf: view.leaf, file: view.file, mode: view.getMode(), scroll: view.currentMode.getScroll() };
		const leaf = isNewTab ? workspace.getLeaf('tab') : view.leaf;
		await leaf.openFile(file, { state: { mode: 'preview' }, eState: { scroll: entry.line } });
		if (!(leaf.view instanceof MarkdownView)) return;
		// A note that was just opened takes longer to draw its formulas.
		scrollTo(leaf.view, entry, 2 * LOOKS);
		const from = origin.file;
		this.offerBack(leaf.view, () => {
			if (isNewTab) {
				if (workspace.getLeavesOfType('markdown').includes(origin.leaf)) workspace.setActiveLeaf(origin.leaf, { focus: true });
			} else if (from) {
				void leaf.openFile(from, { state: { mode: origin.mode }, eState: { scroll: origin.scroll } }).then(async () => {
					// Obsidian draws the note with the next frames.
					await frames(2);
					if (leaf.view instanceof MarkdownView && leaf.view.file?.path === from.path) leaf.view.currentMode.applyScroll(origin.scroll);
				});
			}
		});
	}

	/** Puts the button into the tab of a note that a jump has scrolled. */
	private offerBack(view: MarkdownView, goBack: () => void): void {
		this.removeBack();
		const button = document.createElement('button');
		button.className = BACK_CLASS;
		button.textContent = 'Back';
		button.addEventListener('mousedown', keepFocus);
		button.addEventListener('click', () => {
			this.removeBack();
			goBack();
		});
		view.contentEl.append(button);
		this.back = { view, path: view.file?.path, button };
	}

	private removeBack(): void {
		this.back?.button.remove();
		this.back = null;
	}
}

/** Scrolls a note to a formula by its line first, so that Obsidian draws it. The editor can bring a line to the middle. */
function scrollTo(view: MarkdownView, { label, line }: Candidate, looks = LOOKS): void {
	const isEditing = view.getMode() === 'source';
	if (isEditing) view.editor.scrollIntoView({ from: { line, ch: 0 }, to: { line, ch: 0 } }, true);
	else view.currentMode.applyScroll(line);
	void settle(view.contentEl, label, isEditing, looks);
}

/**
 * Brings the drawn formula to the middle of the note and lets it light up for a moment.
 *
 * @param isInMiddle Whether the line of the formula was brought to the middle, and not to the top.
 * @param looks How often it looks for the formula.
 */
async function settle(content: HTMLElement, label: string, isInMiddle: boolean, looks: number): Promise<void> {
	// Obsidian scrolls and draws with the next frames.
	await frames(2);
	for (let look = 0; look < looks; look++) {
		const formula = drawnFormula(content, label, isInMiddle);
		if (formula) {
			center(formula, content);
			flash(formula);
			// What is drawn around it meanwhile may move it once more.
			await new Promise((resolve) => window.setTimeout(resolve, 2 * LOOK_DELAY));
			if (isShown(formula)) return center(formula, content);
			// It was drawn anew meanwhile, as in a note that was just opened.
			continue;
		}
		await new Promise((resolve) => window.setTimeout(resolve, LOOK_DELAY));
	}
}

/** Whether an element is on the screen. A tab keeps what its other mode drew, out of sight. */
function isShown(element: Element): boolean {
	return element.isConnected && element.getClientRects().length > 0;
}

function frames(count: number): Promise<void> {
	return new Promise((resolve) => {
		const next = (left: number): void => void (left === 0 ? resolve() : window.requestAnimationFrame(() => next(left - 1)));
		next(count);
	});
}

/** Of the formulas with this number that are on the screen, the one nearest to where the jump led. */
function drawnFormula(content: HTMLElement, label: string, isInMiddle: boolean): HTMLElement | null {
	const frame = content.getBoundingClientRect();
	const aim = isInMiddle ? frame.top + frame.height / 2 : frame.top;
	let nearest: { formula: HTMLElement; distance: number } | null = null;
	for (const formula of Array.from(content.querySelectorAll<HTMLElement>(`[${TAGS}]`))) {
		if (!labelsOf(formula).includes(label) || !isShown(formula)) continue;
		const distance = Math.abs(formula.getBoundingClientRect().top - aim);
		if (!nearest || distance < nearest.distance) nearest = { formula, distance };
	}
	return nearest?.formula ?? null;
}

function labelsOf(formula: Element): string[] {
	try {
		const labels: unknown = JSON.parse(formula.getAttribute(TAGS) ?? '');
		return Array.isArray(labels) ? labels.filter((label) => typeof label === 'string') : [];
	} catch {
		return [];
	}
}

/**
 * Scrolls the note so that a formula stands in its middle. Of one that is higher than the note,
 * the point two thirds down comes to the middle, as its end tends to matter more than its start.
 */
function center(formula: HTMLElement, content: HTMLElement): void {
	const scroller = scrollerOf(formula, content);
	if (!scroller) return;
	const [box, frame] = [formula.getBoundingClientRect(), scroller.getBoundingClientRect()];
	const point = box.top + box.height * (box.height > frame.height ? 2 / 3 : 1 / 2);
	scroller.scrollTop += point - (frame.top + frame.height / 2);
}

/** What scrolls the note: the editor in Live Preview, the drawn note in reading view. */
function scrollerOf(formula: HTMLElement, content: HTMLElement): HTMLElement | null {
	for (let each = formula.parentElement; each && content.contains(each); each = each.parentElement) {
		const { overflowY } = getComputedStyle(each);
		if ((overflowY === 'auto' || overflowY === 'scroll') && each.scrollHeight > each.clientHeight) return each;
	}
	return null;
}

function flash(formula: HTMLElement): void {
	formula.classList.add(FLASH_CLASS);
	formula.addEventListener('animationend', () => formula.classList.remove(FLASH_CLASS), { once: true });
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
