import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NgxFieldwright } from './ngx-fieldwright';

describe('NgxFieldwright', () => {
  let component: NgxFieldwright;
  let fixture: ComponentFixture<NgxFieldwright>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NgxFieldwright],
    }).compileComponents();

    fixture = TestBed.createComponent(NgxFieldwright);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
