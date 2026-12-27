import { computed } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { parseDefinition, type FormDefinition } from 'ngx-fieldwright';

/** One problem in the editor's text, with where it is. */
export interface EditorIssue {
  readonly path: string;
  readonly message: string;
}

type Parsed =
  | { readonly ok: true; readonly definition: FormDefinition }
  | { readonly ok: false; readonly issues: readonly EditorIssue[] };

/** Parses the editor's text: first as JSON, then as a definition. */
export function parseText(text: string): Parsed {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return { ok: false, issues: [{ path: '', message: `The text is not valid JSON: ${reason}` }] };
  }
  const result = parseDefinition(json);
  return result.ok
    ? { ok: true, definition: result.definition }
    : {
        ok: false,
        issues: result.issues.map((issue) => ({ path: issue.pathText, message: issue.message })),
      };
}

interface EditorState {
  readonly text: string;
  /** The last definition the text produced; the preview keeps it while the text is broken. */
  readonly lastValid: FormDefinition | null;
}

/** Editor state: the JSON text, its issues and the last valid definition. */
export const EditorStore = signalStore(
  withState<EditorState>({ text: '', lastValid: null }),
  withComputed(({ text }) => {
    const parsed = computed(() => parseText(text()));
    return {
      parsed,
      issues: computed(() => {
        const result = parsed();
        return result.ok ? [] : result.issues;
      }),
      valid: computed(() => parsed().ok),
    };
  }),
  withMethods((store) => ({
    setText(text: string): void {
      const result = parseText(text);
      patchState(store, result.ok ? { text, lastValid: result.definition } : { text });
    },
    load(definition: unknown): void {
      this.setText(JSON.stringify(definition, null, 2));
    },
  })),
);
