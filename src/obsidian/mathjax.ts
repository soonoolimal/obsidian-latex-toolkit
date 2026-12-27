/**
 * Sits between Obsidian and MathJax, so that a formula can be changed right before it is drawn
 * while the note stays as it is.
 *
 * Obsidian draws every formula with `MathJax.tex2chtml`, which is not part of its plugin API.
 */
import { loadMathJax, MarkdownView, type App } from 'obsidian';
import { removeQuoteMarks } from '../core/display/quote-marks';

type Tex2Chtml = (this: unknown, tex: string, options?: { display?: boolean }) => HTMLElement;

interface MathJaxGlobal {
	version?: string;
	tex2chtml?: Tex2Chtml;
}

/** What to do with a formula. `finish` receives the drawn element. */
export interface Rendering {
	transform(tex: string, display: boolean): string;
	finish?(element: HTMLElement): void;
}

export class MathJaxHook {
	rendering: Rendering | null = null;
	/** Number of formulas drawn through the hook, for bug reports. */
	calls = 0;
	private uninstall: (() => void) | null = null;
	private removed = false;

	/** Returns whether MathJax could be reached. */
	async install(): Promise<boolean> {
		await loadMathJax();
		if (this.removed) return true;
		const mathJax = getMathJax();
		const original = mathJax?.tex2chtml;
		if (!mathJax || !original) return false;

		const draw = (that: unknown, source: string, options?: { display?: boolean }): HTMLElement => {
			// Another plugin may still call this after the removal.
			if (this.removed) return original.call(that, source, options);
			this.calls++;
			const tex = removeQuoteMarks(source);
			const rendering = this.rendering;
			if (!rendering) return original.call(that, tex, options);
			const element = original.call(that, rendering.transform(tex, options?.display ?? true), options);
			rendering.finish?.(element);
			return element;
		};
		const replacement: Tex2Chtml = function (tex, options) {
			return draw(this, tex, options);
		};
		mathJax.tex2chtml = replacement;

		this.uninstall = () => {
			// Another plugin may have wrapped our function. Then it has to stay, without effect.
			if (mathJax.tex2chtml === replacement) mathJax.tex2chtml = original;
		};
		return true;
	}

	remove(): void {
		this.removed = true;
		this.rendering = null;
		this.uninstall?.();
		this.uninstall = null;
	}

	/** Facts about the MathJax that Obsidian loaded, for bug reports. */
	describe(): Record<string, unknown> {
		const mathJax = getMathJax();
		return {
			version: mathJax?.version ?? null,
			functions: Object.keys(mathJax ?? {}).filter((key) => key.startsWith('tex')),
			installed: this.uninstall !== null,
			calls: this.calls,
		};
	}
}

/** Draws the formulas of open notes again. `isAffected` gets the text of a note. */
export async function redrawNotes(app: App, isAffected: (text: string) => boolean = () => true): Promise<void> {
	for (const leaf of app.workspace.getLeavesOfType('markdown')) {
		// Notes in tabs that were not opened yet have nothing drawn.
		if (!(leaf.view instanceof MarkdownView) || !isAffected(leaf.view.getViewData())) continue;
		// Not part of the plugin API, but the only way that also redraws Live Preview.
		const { rebuildView } = leaf as { rebuildView?: () => Promise<void> | void };
		if (rebuildView) await rebuildView.call(leaf);
		else leaf.view.previewMode.rerender(true);
	}
}

export function getMathJax(): MathJaxGlobal | undefined {
	return (window as { MathJax?: MathJaxGlobal }).MathJax;
}
