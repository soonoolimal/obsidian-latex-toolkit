import { describe, expect, it } from 'vitest';
import { isColor, isColorName, paintFormula, paletteCss } from '../../../src/core/display/palette';

const PALETTE = new Map([
	['red', 'crimson'],
	['green', 'limegreen'],
	['blue', 'red'],
	['gray', 'gray'],
]);
const paint = (tex: string): string => paintFormula(tex, PALETTE);

describe('paintFormula', () => {
	it.each([
		['\\textcolor{green}{x}', '\\textcolor{limegreen}{x}'],
		['\\textcolor {green} {x_{1}}', '\\textcolor {limegreen} {x_{1}}'],
		['{\\color{red} x}', '{\\color{crimson} x}'],
		['\\colorbox{green}{$x$}', '\\colorbox{limegreen}{$x$}'],
		['\\fcolorbox{green}{red}{x}', '\\fcolorbox{limegreen}{crimson}{x}'],
		['\\textcolor{green}{\\textcolor{red}{x}}', '\\textcolor{limegreen}{\\textcolor{crimson}{x}}'],
		['\\textcolor{blue}{x}', '\\textcolor{red}{x}'],
		['\\textcolor{green}{red}', '\\textcolor{limegreen}{red}'],
		['\\colorbox{green}{red}', '\\colorbox{limegreen}{red}'],
		['\\text{50% of} \\textcolor{green}{x}', '\\text{50% of} \\textcolor{limegreen}{x}'],
	])('shows the colour of the palette: %j', (tex, expected) => {
		expect(paint(tex)).toBe(expected);
	});

	it.each([
		'\\textcolor{limegreen}{x}',
		'\\textcolor{#00ff00}{x}',
		'\\textcolor[rgb]{0,1,0}{x}',
		'\\textcolor{gray}{x}',
		'\\textcolor{Green}{x}',
		'\\text{green}',
		'a \\\\color{green}',
		'\\textcolor{gre',
		'% \\textcolor{green}{x}',
		'x % {\\color{green} y}\nz',
		'\\verb|\\color{green}|',
		'',
	])('leaves %j alone', (tex) => {
		expect(paint(tex)).toBe(tex);
	});
});

describe('paletteCss', () => {
	it('has a rule for every name that looks different', () => {
		const css = paletteCss(PALETTE);
		expect(css.split('\n').slice(1)).toHaveLength(3);
		expect(css).toContain('[style="color: green"]');
		expect(css).toContain('{ color: limegreen !important; }');
		expect(paletteCss(new Map())).not.toContain('color:');
	});

	it('has a variable for every name', () => {
		expect(paletteCss(PALETTE).split('\n')[0]).toBe(
			'body { --latex-toolkit-red: crimson; --latex-toolkit-green: limegreen; --latex-toolkit-blue: red; --latex-toolkit-gray: gray; }',
		);
	});
});

describe('names and values', () => {
	it.each(['red', 'my-red', 'red2'])('takes the name %j', (name) => {
		expect(isColorName(name)).toBe(true);
	});

	it.each(['', '2red', 'my red', 'red;', '빨강'])('refuses the name %j', (name) => {
		expect(isColorName(name)).toBe(false);
	});

	it.each(['crimson', '#1e90ff', '#FFF'])('takes the colour %j', (color) => {
		expect(isColor(color)).toBe(true);
	});

	it.each(['', '#12', '#12345', 'rgb(1, 2, 3)', 'red; }', 'hsl(1 50% 50%)'])('refuses the colour %j', (color) => {
		expect(isColor(color)).toBe(false);
	});
});
