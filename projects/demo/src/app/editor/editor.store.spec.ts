import { TestBed } from '@angular/core/testing';

import { EditorStore } from './editor.store';

const valid = {
  schemaVersion: 1,
  id: 'x',
  fields: [{ kind: 'text', name: 'name', label: 'Name' }],
};

describe('EditorStore (5.1)', () => {
  const store = () => {
    TestBed.configureTestingModule({ providers: [EditorStore] });
    return TestBed.inject(EditorStore);
  };

  it('valid text has no issues and becomes the last valid definition', () => {
    const s = store();
    s.load(valid);
    expect(s.valid()).toBe(true);
    expect(s.issues()).toEqual([]);
    expect(s.lastValid()?.fields[0].label).toBe('Name');
  });

  it('a missing label is reported at its path, and the last valid definition stays', () => {
    const s = store();
    s.load(valid);
    s.load({ ...valid, fields: [{ kind: 'text', name: 'name' }] });
    expect(s.valid()).toBe(false);
    expect(s.issues()).toEqual([expect.objectContaining({ path: 'fields[0].label' })]);
    expect(s.lastValid()?.fields[0].label).toBe('Name');
  });

  it('text that is not JSON is one issue', () => {
    const s = store();
    s.setText('{ "fields": [');
    expect(s.issues()).toHaveLength(1);
    expect(s.issues()[0].message).toContain('not valid JSON');
  });
});
