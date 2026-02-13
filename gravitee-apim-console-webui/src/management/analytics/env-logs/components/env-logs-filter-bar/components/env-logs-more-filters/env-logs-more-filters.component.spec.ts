/*
 * Copyright (C) 2015 The Gravitee team (http://gravitee.io)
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
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { provideHttpClient } from '@angular/common/http';

import { EnvLogsMoreFiltersComponent } from './env-logs-more-filters.component';
import { EnvLogsMoreFiltersHarness } from './env-logs-more-filters.harness';

import { DEFAULT_MORE_FILTERS, ENV_LOGS_DEFAULT_PERIOD } from '../../../../models/env-logs-more-filters.model';

describe('EnvLogsMoreFiltersComponent', () => {
  let fixture: ComponentFixture<EnvLogsMoreFiltersComponent>;
  let harness: EnvLogsMoreFiltersHarness;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EnvLogsMoreFiltersComponent],
      providers: [provideNoopAnimations(), provideHttpClient()],
    }).compileComponents();

    fixture = TestBed.createComponent(EnvLogsMoreFiltersComponent);
    fixture.componentRef.setInput('showMoreFilters', true);
    fixture.componentRef.setInput('formValues', DEFAULT_MORE_FILTERS);
    fixture.detectChanges();

    harness = await TestbedHarnessEnvironment.harnessForFixture(fixture, EnvLogsMoreFiltersHarness);
  });

  afterEach(() => {
    fixture.destroy();
  });

  it('should create', () => {
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should display period select when panel is open', async () => {
    const periodSelect = await harness.getPeriod();
    expect(periodSelect).toBeTruthy();
  });

  it('should display status input when panel is open', async () => {
    expect(await harness.hasStatusInput()).toBe(true);
  });

  it('should emit apply and close events when clicking Show results', async () => {
    const applySpy = jest.fn();
    const closeSpy = jest.fn();
    fixture.componentInstance.applyMoreFilters.subscribe(applySpy);
    fixture.componentInstance.closeMoreFilters.subscribe(closeSpy);

    await harness.clickApply();

    expect(applySpy).toHaveBeenCalledWith(expect.objectContaining({ period: ENV_LOGS_DEFAULT_PERIOD, from: null, to: null }));
    expect(closeSpy).toHaveBeenCalled();
  });

  it('should reset values and emit when clicking Clear all', async () => {
    const applySpy = jest.fn();
    fixture.componentInstance.applyMoreFilters.subscribe(applySpy);

    await harness.clickClearAll();

    expect(applySpy).toHaveBeenCalledWith(expect.objectContaining({ period: ENV_LOGS_DEFAULT_PERIOD, from: null, to: null }));
  });

  it('should emit close event when clicking the close button', async () => {
    const closeSpy = jest.fn();
    fixture.componentInstance.closeMoreFilters.subscribe(closeSpy);

    await harness.clickClose();

    expect(closeSpy).toHaveBeenCalled();
  });

  it('should display entrypoints select when panel is open', async () => {
    const entrypointsSelect = await harness.getEntrypoints();
    expect(entrypointsSelect).toBeTruthy();
  });

  it('should display HTTP methods select when panel is open', async () => {
    const methodsSelect = await harness.getMethods();
    expect(methodsSelect).toBeTruthy();
  });

  it('should display plans select when panel is open', async () => {
    const plansSelect = await harness.getPlans();
    expect(plansSelect).toBeTruthy();
  });

  it('should include selected entrypoints in apply emission', async () => {
    const applySpy = jest.fn();
    fixture.componentInstance.applyMoreFilters.subscribe(applySpy);

    const entrypointsSelect = (await harness.getEntrypoints())!;
    await entrypointsSelect.open();
    const [option] = await entrypointsSelect.getOptions({ text: 'HTTP Proxy' });
    await option.click();

    await harness.clickApply();

    expect(applySpy).toHaveBeenCalledWith(expect.objectContaining({ entrypoints: ['http-proxy'] }));
  });

  it('should include selected methods in apply emission', async () => {
    const applySpy = jest.fn();
    fixture.componentInstance.applyMoreFilters.subscribe(applySpy);

    const methodsSelect = (await harness.getMethods())!;
    await methodsSelect.open();
    const [option] = await methodsSelect.getOptions({ text: 'GET' });
    await option.click();

    await harness.clickApply();

    expect(applySpy).toHaveBeenCalledWith(expect.objectContaining({ methods: ['GET'] }));
  });

  it('should include selected plans in apply emission', async () => {
    const applySpy = jest.fn();
    fixture.componentInstance.applyMoreFilters.subscribe(applySpy);

    const plansSelect = (await harness.getPlans())!;
    await plansSelect.open();
    const [option] = await plansSelect.getOptions({ text: 'Gold Plan' });
    await option.click();

    await harness.clickApply();

    expect(applySpy).toHaveBeenCalledWith(expect.objectContaining({ plans: ['plan-2'] }));
  });
});
