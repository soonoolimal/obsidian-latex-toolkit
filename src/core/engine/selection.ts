/** Puts the selected text into the templates of the `visual` groups (docs/features.md 16.3). */
import type { TemplatePart } from './template';

const WHOLE = '${VISUAL}';
const EACH_LINE = '${EACH_LINE}';

/** Whether the template applies to each selected line on its own, as `> ` does. */
export function isPerLine(parts: TemplatePart[]): boolean {
	return parts.some((part) => typeof part === 'string' && part.includes(EACH_LINE));
}

export function fillSelection(parts: TemplatePart[], selected: string): TemplatePart[] {
	return parts.map((part) => {
		if (typeof part !== 'string') return part;
		return part
			.split('\n')
			.map((line) => (line.includes(EACH_LINE) ? repeat(line, selected) : line))
			.join('\n')
			.replaceAll(WHOLE, () => selected);
	});
}

function repeat(line: string, selected: string): string {
	return selected
		.split('\n')
		.map((each) => line.replaceAll(EACH_LINE, () => each))
		.join('\n');
}
