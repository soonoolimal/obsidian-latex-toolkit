/** Shows colour names in the colours of the palette (docs/features.md 8.3). */

export interface PaletteColor {
	/** As written in notes, such as `green`. */
	name: string;
	/** What is shown for it: a CSS name such as `limegreen`, or a hex value. */
	color: string;
}

/** Commands whose arguments start with colours. `\\` comes first, so that it is not read as part of one. */
const PIECE = /\\\\|(\\(?:text)?color|\\colorbox|\\fcolorbox)(\s*\{)([^{}]*)(\})(?:(\s*\{)([^{}]*)(\}))?/g;

/** Puts the colours of the palette into a formula, as in `\textcolor{limegreen}{x}` for `green`. */
export function paintFormula(tex: string, palette: ReadonlyMap<string, string>): string {
	const paint = (name = ''): string => palette.get(name.trim()) ?? name;
	return tex.replace(PIECE, (piece: string, command?: string, ...groups: (string | undefined)[]) => {
		if (command === undefined) return piece;
		const [open, first, close, nextOpen = '', next = '', nextClose = ''] = groups;
		// Only `\fcolorbox` has a second colour, that of the background.
		return [command, open, paint(first), close, nextOpen, command === '\\fcolorbox' ? paint(next) : next, nextClose].join('');
	});
}

/**
 * The rules that colour HTML such as `<span style="color: green;">`, and a variable for every colour,
 * such as `--latex-toolkit-green`, for snippets.css.
 */
export function paletteCss(palette: ReadonlyMap<string, string>): string {
	const variables = [...palette].map(([name, color]) => `--latex-toolkit-${name}: ${color};`);
	const rules = [...palette]
		.filter(([name, color]) => name !== color)
		.map(([name, color]) => `:is(${selectorsOf(name).join(', ')}):not(mjx-container *) { color: ${color} !important; }`);
	return [`body { ${variables.join(' ')} }`, ...rules].join('\n');
}

/** `color` may stand between other declarations, but `background-color` does not count. */
function selectorsOf(name: string): string[] {
	return [`color: ${name}`, `color:${name}`].flatMap((style) => [
		`[style="${style}"]`,
		`[style^="${style};"]`,
		...[' ', ';'].flatMap((before) => [`[style*="${before}${style};"]`, `[style$="${before}${style}"]`]),
	]);
}

export function isColorName(name: string): boolean {
	return /^[A-Za-z][A-Za-z0-9-]*$/.test(name);
}

/** Other notations, such as `rgb(...)`, hold signs that mean something else in LaTeX. */
export function isColor(color: string): boolean {
	return /^(?:[A-Za-z]+|#(?:[0-9A-Fa-f]{3}|[0-9A-Fa-f]{6}))$/.test(color);
}
