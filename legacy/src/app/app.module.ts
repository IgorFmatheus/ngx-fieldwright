// Illustrative reconstruction of a 2021 dynamic forms engine (Angular 12, Reactive Forms, RxJS,
// NGXS). Written from scratch for the 2022 vs 2026 comparison; it is not the original code.

import { NgModule } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatNativeDateModule } from '@angular/material/core';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { BrowserModule } from '@angular/platform-browser';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { NgxsModule } from '@ngxs/store';
import { AppComponent } from './app.component';
import { DynamicFieldsComponent } from './dynamic-field.component';
import { DynamicFormComponent } from './dynamic-form.component';
import { FormState } from './state/form.state';

@NgModule({
  declarations: [AppComponent, DynamicFormComponent, DynamicFieldsComponent],
  imports: [
    BrowserModule,
    BrowserAnimationsModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatCheckboxModule,
    MatDatepickerModule,
    MatInputModule,
    MatNativeDateModule,
    MatSelectModule,
    NgxsModule.forRoot([FormState]),
  ],
  bootstrap: [AppComponent],
})
export class AppModule {}
