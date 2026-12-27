import { JsonPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  createEnvironmentInjector,
  EnvironmentInjector,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatToolbarModule } from '@angular/material/toolbar';
import { createForm, FwForm, type FormValue } from 'ngx-fieldwright';

import { EditorStore } from './editor/editor.store';
import { EXAMPLES } from './examples';

/** Today as YYYY-MM-DD from the clock; the engine itself never reads it. */
function todayIso(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

@Component({
  selector: 'demo-root',
  imports: [FwForm, JsonPipe, MatButtonModule, MatToolbarModule],
  providers: [EditorStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  protected readonly store = inject(EditorStore);
  protected readonly examples = EXAMPLES;
  protected readonly submitted = signal<FormValue | null>(null);

  private readonly environment = inject(EnvironmentInjector);
  private readonly today = signal(todayIso());
  private formInjector: EnvironmentInjector | null = null;

  /**
   * The form of the last valid definition, rebuilt only when that definition changes. Each form
   * lives in its own injector, destroyed with the next one, so its effects do not pile up.
   */
  protected readonly compiled = computed(() => {
    const definition = this.store.lastValid();
    return untracked(() => {
      this.formInjector?.destroy();
      this.formInjector = null;
      if (!definition) return null;
      this.formInjector = createEnvironmentInjector([], this.environment);
      return createForm(definition, { today: this.today, injector: this.formInjector });
    });
  });

  constructor() {
    this.store.load(EXAMPLES[0].definition);
  }

  protected load(definition: unknown): void {
    this.submitted.set(null);
    this.store.load(definition);
  }

  protected edit(event: Event): void {
    this.store.setText((event.target as HTMLTextAreaElement).value);
  }
}
