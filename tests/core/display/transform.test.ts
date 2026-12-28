import { describe, expect, it } from 'vitest';
import { changesNote, makeTransform } from '../../../src/core/display/transform';
import { DEFAULT_SETTINGS, type Settings } from '../../../src/core/settings';

const transform = (change: Partial<Settings> = {}) => makeTransform({ ...DEFAULT_SETTINGS, ...change });
const same = (tex: string): string => tex;

describe('makeTransform', () => {
	it('does everything in one go', () => {
		const tex = '\n> \\begin{align}\n> \\underbrace{x}_{1} \\\\\n> y\n> \\end{align}\n> ';
		expect(transform()(tex)).toBe('\n\\begin{align}\n\\underbrace{x}_{\\large 1} \\\\[0.5em]\ny\n\\end{align}\n');
	});

	it('paints with the palette', () => {
		expect(transform()('\\textcolor{green}{x}')).toBe('\\textcolor{limegreen}{x}');
		expect(transform({ palette: [{ name: 'green', color: 'rgb(0' }] })('\\textcolor{green}{x}')).toBe('\\textcolor{green}{x}');
	});

	it('takes the marks of a callout away whatever the settings are', () => {
		const off = transform({ rowGap: false, labelSizes: [], palette: [] });
		expect(off('\n> \\begin{align}\n> a \\\\\n> b\n> \\end{align}\n> ')).toBe('\n\\begin{align}\na \\\\\nb\n\\end{align}\n');
	});

	it('uses the size and the environments of the settings', () => {
		const custom = transform({ rowGapSize: ' 1ex ', rowGapEnvironments: ['bmatrix'] });
		expect(custom('\\begin{bmatrix}1\\\\2\\end{bmatrix}')).toBe('\\begin{bmatrix}1\\\\[1ex]2\\end{bmatrix}');
		expect(custom('\\begin{align}1\\\\2\\end{align}')).toBe('\\begin{align}1\\\\2\\end{align}');
	});
});

describe('changesNote', () => {
	it.each([
		'text\n$$\n\\begin{align}\na \\\\\nb\n\\end{align}\n$$',
		'costs $5 and then $\\underbrace{x}_{1}$',
		'$$\n\\begin{align}\na &\\text{if $x$} \\\\\nb\n\\end{align}\n$$',
		'> $$\n> x\n> $$',
	])('finds a formula in %j', (note) => {
		expect(changesNote(note, same, transform())).toBe(true);
	});

	it.each(['', 'text', '> a\n> b', '$x$ and $$y$$', '$$\n\\begin{bmatrix}1 \\\\ 2\\end{bmatrix}\n$$'])('leaves %j alone', (note) => {
		expect(changesNote(note, same, transform())).toBe(false);
	});

	it('only looks at what the change is about', () => {
		const note = '$$\n\\begin{align}\na \\\\\nb\n\\end{align}\n$$';
		expect(changesNote(note, transform(), transform({ labelSizes: [] }))).toBe(false);
		expect(changesNote(note, transform(), transform({ rowGapSize: '1em' }))).toBe(true);
	});
});
