import { describe, expect, it } from 'vitest';
import { numberingNotice, type NumberingReport, unclosedNotice } from '../../../src/core/equations/report';

const NOTHING: NumberingReport = {
	count: 0,
	changed: false,
	citations: 0,
	citationsElsewhere: 0,
	notes: 0,
	shared: [],
	repeated: [],
	failed: [],
	missing: [],
	stale: [],
	staleNotes: [],
};

describe('numberingNotice', () => {
	it.each<[Partial<NumberingReport>, string]>([
		[{}, 'This note has no equations to number.'],
		[{ count: 12, changed: true }, 'Numbered 12 equations.'],
		[{ count: 1, changed: true }, 'Numbered 1 equation.'],
		[{ count: 12 }, 'All 12 equations have their numbers already.'],
		[{ count: 1 }, 'The equation has its number already.'],
		[{ count: 3, changed: true, citations: 1 }, 'Numbered 3 equations.\nUpdated 1 citation in this note.'],
		[
			{ count: 3, changed: true, citations: 2, citationsElsewhere: 5, notes: 2 },
			'Numbered 3 equations.\nUpdated 2 citations in this note and 5 in 2 other notes.',
		],
		[{ count: 3, changed: true, citationsElsewhere: 1, notes: 1 }, 'Numbered 3 equations.\nUpdated 1 citation in 1 other note.'],
		[{ count: 3, missing: [12] }, 'All 3 equations have their numbers already.\nA citation on line 12 names a number that no equation has.'],
		[
			{ count: 3, changed: true, missing: [4, 12] },
			'Numbered 3 equations.\nCitations on lines 4, 12 name numbers that no equation has.',
		],
		[{ missing: [2] }, 'This note has no equations to number.\nA citation on line 2 names a number that no equation has.'],
		[
			{ count: 3, changed: true, repeated: ['1.2'] },
			'Numbered 3 equations.\nMore than one equation had the number 1.2. Its citations now point to the first one.',
		],
		[{ count: 3, shared: [12] }, 'All 3 equations have their numbers already.\nSkipped the equation on line 12: it shares a line with text.'],
		[
			{ count: 3, shared: [12, 30] },
			'All 3 equations have their numbers already.\nSkipped 2 equations that share a line with text: lines 12, 30.',
		],
		[
			{ count: 3, shared: [12, 12] },
			'All 3 equations have their numbers already.\nSkipped 2 equations that share a line with text: line 12.',
		],
		[{ count: 3, changed: true, failed: ['a/b.md'] }, 'Numbered 3 equations.\nCould not update the citations in a/b.md.'],
		[{ count: 3, changed: true, stale: [7] }, 'Numbered 3 equations.\nA citation on line 7 named a number that no equation had. An equation has it now.'],
		[
			{ count: 3, changed: true, stale: [7, 9] },
			'Numbered 3 equations.\nCitations on lines 7, 9 named numbers that no equation had. Equations have them now.',
		],
		[
			{ count: 3, changed: true, staleNotes: ['a/b.md'] },
			'Numbered 3 equations.\nA citation in a/b.md named a number that no equation had. An equation has it now.',
		],
	])('says what happened for %j', (report, expected) => {
		expect(numberingNotice({ ...NOTHING, ...report })).toBe(expected);
	});

	it('names the line of a `$$` that is never closed', () => {
		expect(unclosedNotice(7)).toBe('The $$ on line 7 is never closed. No equation was numbered.');
	});
});
