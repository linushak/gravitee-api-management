/*
 * Copyright (C) 2026 The Gravitee team (http://gravitee.io)
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *         http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
import { OverlayModule } from '@angular/cdk/overlay';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';

import { DropdownSearchComponent, ResultsLoaderOutput, SelectOption } from './dropdown-search.component';

describe('DropdownSearchComponent', () => {
  let component: DropdownSearchComponent;
  let fixture: ComponentFixture<DropdownSearchComponent>;

  const mockOptions: SelectOption[] = [
    { value: 'opt1', label: 'Option 1' },
    { value: 'opt2', label: 'Option 2' },
    { value: 'opt3', label: 'Option 3' },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DropdownSearchComponent, OverlayModule],
      providers: [provideNoopAnimations()],
    }).compileComponents();

    fixture = TestBed.createComponent(DropdownSearchComponent);
    fixture.componentRef.setInput('label', 'Test Label');
    fixture.componentRef.setInput('options', mockOptions);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ControlValueAccessor', () => {
    it('should write value and update selected count', () => {
      component.writeValue(['opt1', 'opt2']);
      expect(component['_value']).toEqual(['opt1', 'opt2']);
      expect(component['selectedCount']()).toBe(2);
    });

    it('should handle null value in writeValue', () => {
      component.writeValue(null as unknown as string[]);
      expect(component['_value']).toEqual([]);
      expect(component['selectedCount']()).toBe(0);
    });

    it('should handle empty array in writeValue', () => {
      component.writeValue([]);
      expect(component['_value']).toEqual([]);
      expect(component['selectedCount']()).toBe(0);
    });

    it('should register onChange callback and invoke it on value update', () => {
      let calledWith: string[] | undefined;
      component.registerOnChange((val: string[]) => {
        calledWith = val;
      });
      component['updateValue'](['opt1']);
      expect(calledWith).toEqual(['opt1']);
    });

    it('should register onTouched callback and invoke it on value update', () => {
      let touched = false;
      component.registerOnTouched(() => {
        touched = true;
      });
      component['updateValue'](['opt1']);
      expect(touched).toBe(true);
    });

    it('should set disabled state', () => {
      component.setDisabledState(true);
      expect(component['isDisabled']).toBe(true);

      component.setDisabledState(false);
      expect(component['isDisabled']).toBe(false);
    });
  });

  describe('overlay', () => {
    it('should not open overlay when disabled', () => {
      component.setDisabledState(true);
      component.toggleOverlay(new Event('click'));
      expect(component['isOpen']()).toBe(false);
    });

    it('should open overlay on toggle', () => {
      component.toggleOverlay(new Event('click'));
      expect(component['isOpen']()).toBe(true);
    });

    it('should close overlay on second toggle', () => {
      component.toggleOverlay(new Event('click'));
      expect(component['isOpen']()).toBe(true);

      component.toggleOverlay(new Event('click'));
      expect(component['isOpen']()).toBe(false);
    });

    it('should close overlay on destroy', () => {
      component.toggleOverlay(new Event('click'));
      expect(component['isOpen']()).toBe(true);

      component.ngOnDestroy();
      expect(component['isOpen']()).toBe(false);
    });
  });

  describe('selection management', () => {
    it('should add value on selection change', () => {
      let calledWith: string[] | undefined;
      component.registerOnChange((val: string[]) => {
        calledWith = val;
      });

      component['onSelectionChange']('opt1');
      expect(component['_value']).toEqual(['opt1']);
      expect(calledWith).toEqual(['opt1']);
      expect(component['selectedCount']()).toBe(1);
    });

    it('should remove value on duplicate selection', () => {
      component.writeValue(['opt1', 'opt2']);
      let calledWith: string[] | undefined;
      component.registerOnChange((val: string[]) => {
        calledWith = val;
      });

      component['onSelectionChange']('opt1');
      expect(component['_value']).toEqual(['opt2']);
      expect(calledWith).toEqual(['opt2']);
      expect(component['selectedCount']()).toBe(1);
    });

    it('should clear all values when updateValue is called with empty array', () => {
      component.writeValue(['opt1', 'opt2']);
      component['updateValue']([]);
      expect(component['_value']).toEqual([]);
      expect(component['selectedCount']()).toBe(0);
    });

    it('should not mutate original value array on selection change', () => {
      const original = ['opt1', 'opt2'];
      component.writeValue(original);
      component['onSelectionChange']('opt3');

      // Original array should not be mutated
      expect(original).toEqual(['opt1', 'opt2']);
      // Component value should have the new addition
      expect(component['_value']).toEqual(['opt1', 'opt2', 'opt3']);
    });
  });

  describe('results loading', () => {
    it('should use custom resultsLoader when provided', async () => {
      const customLoader = jest.fn(({ searchTerm }: { searchTerm: string; page: number }) => {
        const filtered = mockOptions.filter(o => o.label.toLowerCase().includes(searchTerm.toLowerCase()));
        return of({ data: filtered, hasNextPage: false } as ResultsLoaderOutput);
      });

      fixture.componentRef.setInput('resultsLoader', customLoader);
      fixture.detectChanges();
      await fixture.whenStable();

      // Open the overlay to trigger results loading
      component.toggleOverlay(new Event('click'));
      fixture.detectChanges();
      await fixture.whenStable();

      expect(component['isOpen']()).toBe(true);
      expect(customLoader).toHaveBeenCalled();
    });
  });
});
