/**
 * Temporary: checks inside Obsidian that the MathJax hook reaches both editing and reading view.
 * Unit 7 replaces it with the real display features.
 */
import type { Rendering } from './mathjax';

export const displayTest: Rendering = {
	// Good enough for the test note. The real rule is in docs/features.md 6.1.
	transform: (tex) => tex.replace(/\\\\(?!\s*\[)/g, '\\\\[0.5em]'),
	finish: (element) => {
		element.style.color = 'crimson';
	},
};
