import { NgComponentOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, type Type } from '@angular/core';
import type { FieldTree } from '@angular/forms/signals';

import type { FieldDefinition, GroupField } from '../definition/schema/field.schema';
import type { FieldValue, FormValue } from '../compiler/values';
import { FwCheckboxField } from './fields/checkbox-field';
import { FwDateField } from './fields/date-field';
import { FwNumberField } from './fields/number-field';
import { FwSelectField } from './fields/select-field';
import { FwTextField } from './fields/text-field';
import { uniqueId } from './ids';

type ValueKind = Exclude<FieldDefinition['kind'], 'group'>;

/** The component for each value kind. RF-07 makes this map open to applications. */
const KINDS: Readonly<Record<ValueKind, Type<unknown>>> = {
  text: FwTextField,
  number: FwNumberField,
  select: FwSelectField,
  checkbox: FwCheckboxField,
  date: FwDateField,
};

/**
 * Renders a list of fields in definition order with their Signal Forms fields. Hidden fields
 * are not rendered (their values stay in the model); a group is a fieldset holding its own list.
 */
@Component({
  selector: 'fw-field-list',
  imports: [NgComponentOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (field of fields(); track field.name) {
      @let child = childOf(field);
      @if (!child().hidden()) {
        @if (field.kind === 'group') {
          <fieldset class="fw-group" [attr.aria-describedby]="field.hint ? hintIdOf(field) : null">
            <legend>{{ field.label }}</legend>
            @if (field.hint; as hint) {
              <p class="fw-hint" [id]="hintIdOf(field)">{{ hint }}</p>
            }
            <fw-field-list [fields]="field.fields" [tree]="$any(child)" />
          </fieldset>
        } @else {
          <ng-container
            *ngComponentOutlet="componentOf(field.kind); inputs: { field, tree: child }"
          />
        }
      }
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .fw-group {
      display: flex;
      flex-direction: column;
      gap: 4px;
      margin: 8px 0;
      padding: 12px 16px;
      border: 1px solid var(--mat-sys-outline-variant);
      border-radius: 12px;
    }
    legend {
      padding: 0 4px;
      font: var(--mat-sys-title-small);
    }
    .fw-hint {
      margin: 0 0 8px;
      font: var(--mat-sys-body-small);
      color: var(--mat-sys-on-surface-variant);
    }
  `,
})
export class FwFieldList {
  readonly fields = input.required<readonly FieldDefinition[]>();
  readonly tree = input.required<FieldTree<FormValue>>();

  private readonly hintIds = new Map<GroupField, string>();

  protected childOf(field: FieldDefinition): FieldTree<FieldValue | FormValue> {
    return this.tree()[field.name] as FieldTree<FieldValue | FormValue>;
  }

  protected componentOf(kind: ValueKind): Type<unknown> {
    return KINDS[kind];
  }

  protected hintIdOf(group: GroupField): string {
    let id = this.hintIds.get(group);
    if (!id) this.hintIds.set(group, (id = uniqueId('fw-hint')));
    return id;
  }
}
