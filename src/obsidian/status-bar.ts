/** Shows in the status bar how the plugin reads the place of the cursor. */
import { syntaxTree } from '@codemirror/language';
import type { Extension } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { getCursorContext, type CursorContext } from '../editor/context';

export function statusBarExtension(element: HTMLElement, isShown: () => boolean): Extension {
	return EditorView.updateListener.of((update) => {
		if (!isShown()) return;
		const parsed = syntaxTree(update.startState) !== syntaxTree(update.state);
		if (!update.docChanged && !update.selectionSet && !update.focusChanged && !parsed) return;
		if (update.view.hasFocus) element.setText(describeContext(getCursorContext(update.state)));
	});
}

export function describeContext({ formula, tex }: CursorContext): string {
	if (!formula || !tex) return 'Text';
	const parts = [formula.kind === 'block' ? 'Block math' : 'Inline math'];
	parts.push(...tex.environments);
	if (tex.environments.length > 0) parts.push(`column ${tex.cellsBefore + 1}`);
	if (tex.braceDepth > 0) parts.push(`{} depth ${tex.braceDepth}`);
	if (tex.mode !== 'math') {
		parts.push(`in ${tex.argumentOf ?? ''} (${tex.mode === 'text' ? 'words' : 'kept as typed'})`);
	}
	return parts.join(' › ');
}
