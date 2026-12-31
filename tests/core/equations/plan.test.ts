import { describe, expect, it } from 'vitest';
import { applyChanges } from '../../../src/core/equations/number';
import { type Plan, planNumbering } from '../../../src/core/equations/plan';

function lines(...parts: string[]): string {
	return parts.join('\n');
}

function plan(text: string, levels = 3): Plan {
	const made = planNumbering(text, { levels, fromFirst: true });
	if ('unclosed' in made) throw new Error('unclosed');
	return made;
}

function run(text: string): string {
	return applyChanges(text, plan(text).changes);
}

describe('planNumbering', () => {
	it('numbers the formulas and takes the citations along', () => {
		const note = lines('See $\\ref{eq:7,9}$.', '$$', 'x', '\\tag{7}', '$$', '$$', 'y', '\\tag{9}', '$$');
		expect(run(note)).toBe(lines('See $\\ref{eq:1, 2}$.', '$$', 'x', '\\tag{1}', '$$', '$$', 'y', '\\tag{2}', '$$'));
		expect(plan(note)).toMatchObject({ citations: 1, missing: [], stale: [] });
	});

	it('gives the changes in the order of the note', () => {
		const note = lines('$\\ref{eq:2}$', '$$x \\tag{2}$$', '$\\ref{eq:2}$', '$$y$$', '$\\ref{eq:2}$');
		const { changes } = plan(note);
		expect(changes.every((change, index) => index === 0 || change.from >= (changes[index - 1]?.to ?? 0))).toBe(true);
		expect(run(note)).toBe(lines('$\\ref{eq:1}$', '$$', 'x', '\\tag{1}', '$$', '$\\ref{eq:1}$', '$$', 'y', '\\tag{2}', '$$', '$\\ref{eq:1}$'));
	});

	it('changes nothing in a note that is in order', () => {
		const note = lines('See $\\ref{eq:1, 2}$.', '$$', 'x', '\\tag{1}', '$$', '$$', 'y', '\\tag{2}', '$$');
		expect(plan(note).changes).toEqual([]);
	});

	it('tells of a `$$` that nothing closes', () => {
		expect(planNumbering(lines('$$', 'x', '$$', '', '$$', 'y'), { levels: 3, fromFirst: true })).toEqual({ unclosed: 5 });
	});

	it('tells the lines of the citations that still name no formula', () => {
		const note = lines('$\\ref{eq:5}$', '$$', 'x', '$$', '$\\ref{eq:1, 6}$');
		expect(plan(note)).toMatchObject({ missing: [1, 6], stale: [] });
	});

	it.each([
		// The formula 2 is gone, and the formula 3 takes its number.
		[lines('$\\ref{eq:2}$ and $\\ref{eq:3}$', '$$', 'x', '\\tag{1}', '$$', '$$', 'z', '\\tag{3}', '$$'), [1], ['2']],
		// A formula gets its first number, and a citation was written for it in advance.
		[lines('$$', 'x', '$$', 'See $\\ref{eq:1}$.'), [5], ['1']],
		// The lines above the citation grow.
		[lines('$$x \\tag{1}$$', '$$y$$', 'By $\\ref{eq:1~2}$.'), [9], ['2']],
	])('tells the lines of the citations in %j whose number no formula had, and one has now', (note, stale, taken) => {
		const made = plan(note);
		expect(made.stale).toEqual(stale);
		expect([...made.taken]).toEqual(taken);
		expect(made.missing).toEqual([]);
	});

	it('does not count a citation whose formula only changes its number', () => {
		const note = lines('$$', 'w', '$$', '$$', 'x', '\\tag{1}', '$$', '$\\ref{eq:1}$');
		expect(run(note)).toBe(lines('$$', 'w', '\\tag{1}', '$$', '$$', 'x', '\\tag{2}', '$$', '$\\ref{eq:2}$'));
		expect(plan(note)).toMatchObject({ stale: [], missing: [] });
		expect([...plan(note).taken]).toEqual(['2']);
	});

	it('follows the setting for the headings', () => {
		const note = lines('# A', '$$', 'x', '$$');
		expect(applyChanges(note, plan(note, 0).changes)).toBe(lines('# A', '$$', 'x', '\\tag{1}', '$$'));
		expect(run(note)).toBe(lines('# A', '$$', 'x', '\\tag{1.1}', '$$'));
	});
});
