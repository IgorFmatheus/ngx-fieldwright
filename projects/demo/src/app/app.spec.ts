import { TestBed } from '@angular/core/testing';
import { parseDefinition } from 'ngx-fieldwright';

import { App } from './app';
import { EXAMPLES } from './examples';

async function render() {
  TestBed.configureTestingModule({ imports: [App] });
  const fixture = TestBed.createComponent(App);
  await fixture.whenStable();
  const root = fixture.nativeElement as HTMLElement;
  const editor = root.querySelector('textarea') as HTMLTextAreaElement;
  const edit = async (change: (definition: Record<string, unknown>) => void) => {
    const definition = JSON.parse(editor.value) as Record<string, unknown>;
    change(definition);
    editor.value = JSON.stringify(definition, null, 2);
    editor.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  };
  const setText = async (text: string) => {
    editor.value = text;
    editor.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  };
  return { fixture, root, editor, edit, setText };
}

type Fields = { label: string; required?: boolean }[];

describe('demo playground (5.2, 5.3)', () => {
  it('starts with the first example and its form', async () => {
    const { root, editor } = await render();
    expect(editor.value).toContain('"all-kinds"');
    expect(root.querySelector('.issues')?.textContent).toContain('Valid definition');
    expect(root.querySelector('fw-form')?.textContent).toContain('Full name');
  });

  it('a changed label shows in the preview', async () => {
    const { root, edit } = await render();
    await edit((d) => ((d['fields'] as Fields)[0].label = 'Your name'));
    expect(root.querySelector('fw-form')?.textContent).toContain('Your name');
  });

  it('an invalid edit keeps the last form and marks it out of date', async () => {
    const { root, setText } = await render();
    await setText('{ "fields": [');
    expect(root.querySelector('.issues')?.textContent).toContain('not valid JSON');
    expect(root.querySelector('.stale')?.textContent).toContain('Out of date');
    expect(root.querySelector('fw-form')?.textContent).toContain('Full name');
  });

  it('shows the submitted value', async () => {
    const { root, fixture, edit } = await render();
    await edit(
      (d) =>
        (d['fields'] = [
          { kind: 'text', name: 'nick', label: 'Nickname' },
          { kind: 'number', name: 'age', label: 'Age' },
        ]),
    );
    const box = root.querySelector('fw-form input') as HTMLInputElement;
    box.value = '  Ana  ';
    box.dispatchEvent(new Event('input'));
    root.querySelector('form')?.dispatchEvent(new Event('submit', { cancelable: true }));
    await fixture.whenStable();
    // The clean result: trimmed text, null for an empty field.
    expect(root.querySelector('.submitted')?.textContent).toContain('"nick": "Ana"');
    expect(root.querySelector('.submitted')?.textContent).toContain('"age": null');
  });

  it('every example parses, and loading one fills the editor', async () => {
    for (const example of EXAMPLES) expect(parseDefinition(example.definition).ok).toBe(true);
    const { root, editor, fixture } = await render();
    const button = [...root.querySelectorAll('.examples button')].find(
      (b) => b.textContent?.trim() === 'State tax ID',
    ) as HTMLButtonElement;
    button.click();
    await fixture.whenStable();
    expect(editor.value).toContain('"state-tax-id"');
    expect(root.querySelector('fw-form')?.textContent).toContain('State tax ID');
  });
});
