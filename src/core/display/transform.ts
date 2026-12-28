/** Everything that changes about a formula right before it is drawn (docs/features.md 6). */
import { colorsOf, type Settings } from '../settings';
import { resizeLabels } from './label-size';
import { paintFormula } from './palette';
import { removeQuoteMarks } from './quote-marks';
import { readEnvironments, widenRows } from './row-gap';

export type Transform = (tex: string) => string;

export function makeTransform({ rowGap, rowGapSize, rowGapEnvironments, labelSizes, palette }: Settings): Transform {
	const gap = { size: rowGapSize.trim(), environments: readEnvironments(rowGap ? rowGapEnvironments : '') };
	const sizes = new Map(labelSizes.map(({ command, size }) => [command, size]));
	const colors = colorsOf(palette);
	return (tex) => paintFormula(resizeLabels(widenRows(removeQuoteMarks(tex), gap), sizes), colors);
}

/** Whether a formula of the note may look different with another transform. */
export function changesNote(note: string, before: Transform, after: Transform): boolean {
	// Between any two dollars there may be a formula. Taking text for one does no harm here.
	const pieces = [...note.split('$$').slice(1), ...note.split('$').slice(1)];
	return pieces.some((piece) => before(piece) !== after(piece));
}
