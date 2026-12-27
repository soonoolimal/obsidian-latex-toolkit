/** Describes how Obsidian builds a note on the screen, for bug reports. Contains no text of the note. */

const MAX_FORMULAS = 3;
const MAX_DEPTH = 4;

/** The lines around the block formulas that are drawn in the editor. */
export function describeFormulas(editor: HTMLElement): string[][] {
	return Array.from(editor.querySelectorAll('.math-block'))
		.slice(0, MAX_FORMULAS)
		.map((formula) => outline(formula.closest('.cm-line') ?? formula, 0));
}

/** One line for each element: its classes, its display and its height. */
function outline(element: Element, depth: number): string[] {
	const { display } = getComputedStyle(element);
	const height = Math.round(element.getBoundingClientRect().height);
	const name = [element.tagName.toLowerCase(), ...Array.from(element.classList)].join('.');
	const lines = [`${'  '.repeat(depth)}${name} (${display}, ${height}px)`];
	// What is inside a drawn formula tells its content.
	if (depth === MAX_DEPTH || element.tagName === 'MJX-CONTAINER') return lines;
	return [...lines, ...Array.from(element.children).flatMap((child) => outline(child, depth + 1))];
}
