/** The size of block formulas, and how a wide one is shown (docs/features.md 8.5). */

/**
 * The style rule for block formulas.
 *
 * @param size How large they are next to the text, such as `1.1`. `1` is the size of the text.
 * @param scroll Whether a formula that is wider than the text is scrolled inside itself.
 */
export function blockCss(size: string, scroll: boolean): string {
	const styles = [
		isSize(size) ? `font-size: ${size.trim()}em;` : '',
		// Not higher than drawn: MathJax lays a formula out a few pixels higher, which would scroll too.
		scroll ? 'max-width: 100%; overflow-x: auto; overflow-y: hidden;' : '',
	].filter((style) => style !== '');
	return styles.length === 0 ? '' : `body mjx-container[display='true'] { ${styles.join(' ')} }`;
}

/** Whether this is a size. Zero is not one. */
export function isSize(size: string): boolean {
	return /^\d{1,2}(?:\.\d{1,3})?$/.test(size.trim()) && !/^[0.]+$/.test(size.trim());
}
