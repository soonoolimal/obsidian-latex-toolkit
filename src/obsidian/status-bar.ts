/** Shows in the status bar how the plugin reads the place of the cursor. */
import { syntaxTree } from '@codemirror/language';
import type { Extension } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { getCursorContext, type CursorContext } from '../editor/context';

export function statusBarExtension(element: HTMLElement): Extension {
	return EditorView.updateListener.of((update) => {
		const parsed = syntaxTree(update.startState) !== syntaxTree(update.state);
		if (!update.docChanged && !update.selectionSet && !update.focusChanged && !parsed) return;
		if (update.view.hasFocus) element.setText(describeContext(getCursorContext(update.state)));
	});
}

export function describeContext({ formula, tex }: CursorContext): string {
	if (!formula || !tex) return '본문';
	const parts = [formula.kind === 'block' ? '별행 수식' : '인라인 수식'];
	parts.push(...tex.environments);
	if (tex.environments.length > 0) parts.push(`${tex.cellsBefore + 1}번째 칸`);
	if (tex.braceDepth > 0) parts.push(`{} ${tex.braceDepth}겹`);
	if (tex.mode !== 'math') {
		parts.push(`${tex.argumentOf ?? ''} 안 (${tex.mode === 'text' ? '글자' : '변환 안 함'})`);
	}
	return parts.join(' › ');
}
