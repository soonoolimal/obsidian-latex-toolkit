/** The names of the real snippets.js. */
import { readFileSync } from 'node:fs';
import { DEFAULT_SETTINGS, readWords } from '../src/core/settings';
import { parseSnippetFile } from '../src/core/snippets/parse';
import { buildTables } from '../src/core/snippets/table';
import { validateSnippets } from '../src/core/snippets/validate';

const text = readFileSync(new URL('../snippets.js', import.meta.url), 'utf8');

export const data = validateSnippets(parseSnippetFile(text)).data;
export const noteWords = readWords(DEFAULT_SETTINGS.noteWords);
export const leadingSymbols = readWords(DEFAULT_SETTINGS.leadingSymbols);
export const tables = buildTables(data, { noteWords, leadingSymbols });
