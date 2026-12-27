import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form, FormField, required } from '@angular/forms/signals';
import { provideNativeDateAdapter, MAT_DATE_LOCALE } from '@angular/material/core';

import { dateToIso, isoToDate } from '../iso-date';
import { FwDateInput } from './date-input';

@Component({
  imports: [FwDateInput, FormField],
  template: `<fw-date-input [formField]="f.start" label="Start" />`,
})
class Host {
  readonly model = signal({ start: '' });
  readonly f = form(this.model, (p) => required(p.start, { message: 'Start is required' }));
}

function render() {
  TestBed.configureTestingModule({
    providers: [provideNativeDateAdapter(), { provide: MAT_DATE_LOCALE, useValue: 'en-US' }],
  });
  const fixture = TestBed.createComponent(Host);
  fixture.detectChanges();
  const box = fixture.nativeElement.querySelector('input') as HTMLInputElement;
  const type = (text: string) => {
    box.value = text;
    box.dispatchEvent(new Event('input'));
    box.dispatchEvent(new Event('change'));
    box.dispatchEvent(new Event('blur'));
    fixture.detectChanges();
  };
  return { fixture, box, type, host: fixture.componentInstance };
}

describe('iso dates', () => {
  it('converts both ways and rejects impossible dates', () => {
    expect(dateToIso(isoToDate('2026-01-15'))).toBe('2026-01-15');
    expect(isoToDate('2026-02-30')).toBeNull();
    expect(isoToDate('')).toBeNull();
    expect(dateToIso(null)).toBe('');
  });
});

describe('FwDateInput (1.2)', () => {
  it('stores YYYY-MM-DD and shows the locale format', () => {
    const { box, type, host, fixture } = render();
    type('1/15/2026');
    expect(host.model().start).toBe('2026-01-15');
    host.model.set({ start: '2026-03-04' });
    fixture.detectChanges();
    expect(box.value).toBe('3/4/2026');
  });

  it('clearing stores the empty string', () => {
    const { type, host } = render();
    type('1/15/2026');
    type('');
    expect(host.model().start).toBe('');
  });

  it('shows the required error after blur, linked to the box', async () => {
    const { box, fixture } = render();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('mat-error')).toBeNull();
    expect(box.required).toBe(true);
    box.dispatchEvent(new Event('blur'));
    await fixture.whenStable();
    const error = root.querySelector('mat-error');
    expect(error?.textContent).toContain('Start is required');
    expect(box.getAttribute('aria-describedby')).toContain(error?.id ?? 'missing');
    // Material leaves aria-invalid off an empty required box; the field is still marked invalid.
    expect(root.querySelector('.mat-form-field-invalid')).not.toBeNull();
  });
});
