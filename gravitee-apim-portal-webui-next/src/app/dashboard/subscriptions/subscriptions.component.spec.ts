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
import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of } from 'rxjs';

import SubscriptionsComponent from './subscriptions.component';
import { SubscriptionsComponentHarness } from './subscriptions.component.harness';
import { ApplicationsResponse } from '../../../entities/application/application';
import { fakeApplication, fakeApplicationsResponse } from '../../../entities/application/application.fixture';
import { SubscriptionConsumerStatusEnum, SubscriptionStatusEnum } from '../../../entities/subscription';
import { fakeSubscriptionResponse } from '../../../entities/subscription/subscription.fixture';
import { SubscriptionsResponse } from '../../../entities/subscription/subscriptions-response';
import { ApiService } from '../../../services/api.service';

describe('SubscriptionsComponent', () => {
  let fixture: ComponentFixture<SubscriptionsComponent>;
  let harness: SubscriptionsComponentHarness;
  let rootLoader: HarnessLoader;
  let httpTestingController: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SubscriptionsComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideNoopAnimations(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(SubscriptionsComponent);
    httpTestingController = TestBed.inject(HttpTestingController);
    rootLoader = TestbedHarnessEnvironment.documentRootLoader(fixture);
  });

  afterEach(() => {
    httpTestingController.verify();
  });

  async function initHarness() {
    harness = await TestbedHarnessEnvironment.harnessForFixture(fixture, SubscriptionsComponentHarness);
  }

  it('should create', async () => {
    fixture.detectChanges();
    expectApplicationsList();
    expectSubscriptionsList({ data: [], links: { self: '' }, metadata: {} });
    await initHarness();

    expect(fixture.componentInstance).toBeTruthy();
    expect(await harness.host()).toBeTruthy();
  });

  it('should display empty state when no subscriptions', async () => {
    fixture.detectChanges();
    expectApplicationsList();
    expectSubscriptionsList({ data: [], links: { self: '' }, metadata: {} });
    await fixture.whenStable();
    await initHarness();

    expect(await harness.isEmptyStateDisplayed()).toBeTruthy();
  });

  it('should display table when subscriptions exist', async () => {
    fixture.detectChanges();
    expectApplicationsList();
    expectSubscriptionsList(fakeSubscriptionResponse());
    await fixture.whenStable();
    await initHarness();

    expect(await harness.isEmptyStateDisplayed()).toBeFalsy();
  });

  it('should parse rows correctly from response', async () => {
    const response: SubscriptionsResponse = {
      data: [
        {
          id: 'sub-1',
          api: 'api-1',
          application: 'app-1',
          plan: 'plan-1',
          status: 'ACCEPTED',
          created_at: '2026-02-03T23:00:00Z',
          consumerStatus: SubscriptionConsumerStatusEnum.STARTED,
        },
      ],
      metadata: {
        'api-1': { name: 'API One', apiVersion: '1' },
        'app-1': { name: 'App One' },
        'plan-1': { name: 'Plan One' },
      },
      links: { self: '' },
    };

    fixture.detectChanges();
    expectApplicationsList();
    expectSubscriptionsList(response);
    await initHarness();

    expect(fixture.componentInstance.rows().length).toBe(1);
    expect(fixture.componentInstance.rows()[0]).toEqual({
      id: 'sub-1',
      api: 'API One',
      plan: 'Plan One',
      application: 'App One',
      created_at: '2026-02-03T23:00:00Z',
      status: 'Accepted',
    });
  });

  describe('filter initialization', () => {
    it('should initialize with default filter values', async () => {
      fixture.detectChanges();
      expectApplicationsList();
      expectSubscriptionsList({ data: [], links: { self: '' }, metadata: {} });

      expect(fixture.componentInstance.currentPage()).toBe(1);
      expect(fixture.componentInstance.pageSize()).toBe(10);
      expect(fixture.componentInstance.apiFilter.value).toBeNull();
      expect(fixture.componentInstance.applicationFilter.value).toBeNull();
      expect(fixture.componentInstance.statusFilter.value).toEqual([]);
    });

    it('should clear all filters and reset page', async () => {
      fixture.detectChanges();
      expectApplicationsList(fakeApplicationsResponse({ data: [fakeApplication({ id: 'app-1', name: 'App One' })] }));
      expectSubscriptionsList(fakeSubscriptionResponse());
      await fixture.whenStable();
      await initHarness();

      // Set filters programmatically to avoid harness timeouts; each change can trigger a request
      fixture.componentInstance.apiFilter.setValue(['api-1']);
      fixture.componentInstance.applicationFilter.setValue(['app-1']);
      fixture.componentInstance.statusFilter.setValue([SubscriptionStatusEnum.ACCEPTED]);
      fixture.componentInstance.currentPage.set(3);
      await fixture.whenStable();

      // Flush all subscription requests triggered by filter changes
      const filteredReqs = httpTestingController.match(req => req.url.includes('/subscriptions'));
      filteredReqs.forEach(req => req.flush(fakeSubscriptionResponse()));

      fixture.componentInstance.clearFilters();
      await fixture.whenStable(); // wait for navigation and URL → form sync

      // Flush any subscription request triggered by clearFilters (if params changed and refetch occurred)
      const afterClearReqs = httpTestingController.match(req => req.url.includes('/subscriptions'));
      afterClearReqs.forEach(req => req.flush({ data: [], links: { self: '' }, metadata: {} }));

      expect(fixture.componentInstance.apiFilter.value).toBeNull();
      expect(fixture.componentInstance.applicationFilter.value).toBeNull();
      expect(fixture.componentInstance.statusFilter.value).toEqual([]);
      expect(fixture.componentInstance.currentPage()).toBe(1);
    });
  });

  describe('URL sync', () => {
    it('should initialize filters from URL query params', async () => {
      const initialParams = {
        apiIds: ['api-1'],
        statuses: 'ACCEPTED',
        page: '2',
        size: '20',
      };
      TestBed.resetTestingModule();
      await TestBed.configureTestingModule({
        imports: [SubscriptionsComponent],
        providers: [
          provideHttpClient(),
          provideHttpClientTesting(),
          provideNoopAnimations(),
          provideRouter([]),
          {
            provide: ActivatedRoute,
            useValue: {
              snapshot: { queryParams: initialParams },
              queryParams: of(initialParams),
            },
          },
        ],
      }).compileComponents();

      const localFixture = TestBed.createComponent(SubscriptionsComponent);
      const localHttpController = TestBed.inject(HttpTestingController);

      localFixture.detectChanges();
      localHttpController.expectOne(req => req.url.includes('/applications')).flush({ data: [] });
      localHttpController
        .expectOne(req => req.url.includes('/subscriptions'))
        .flush({
          data: [],
          links: { self: '' },
          metadata: {},
        });

      expect(localFixture.componentInstance.apiFilter.value).toEqual(['api-1']);
      expect(localFixture.componentInstance.statusFilter.value).toEqual(['ACCEPTED']);
      expect(localFixture.componentInstance.currentPage()).toBe(2);
      expect(localFixture.componentInstance.pageSize()).toBe(20);

      localHttpController.verify();
    });
  });

  describe('pagination', () => {
    it('should update current page on page change', async () => {
      fixture.detectChanges();
      expectApplicationsList();
      expectSubscriptionsList(fakeSubscriptionResponse());
      await fixture.whenStable();

      fixture.componentInstance.onPageChange(3);
      await fixture.whenStable(); // wait for navigation and URL → form sync

      expect(fixture.componentInstance.currentPage()).toBe(3);
    });

    it('should reset to page 1 on page size change', async () => {
      fixture.detectChanges();
      expectApplicationsList();
      expectSubscriptionsList(fakeSubscriptionResponse());
      await fixture.whenStable();

      fixture.componentInstance.currentPage.set(5);
      fixture.componentInstance.onPageSizeChange(25);
      await fixture.whenStable(); // wait for navigation and URL → form sync

      expect(fixture.componentInstance.pageSize()).toBe(25);
      expect(fixture.componentInstance.currentPage()).toBe(1);
    });
  });

  describe('filter harness', () => {
    it('should expose API, Application, and Status filter dropdowns via harness', async () => {
      fixture.detectChanges();
      expectApplicationsList();
      // Use subscription data so hasSubscriptions() is true and filters are rendered
      expectSubscriptionsList(fakeSubscriptionResponse());
      await fixture.whenStable();
      await initHarness();

      const apiFilter = await harness.getApiFilter();
      const applicationFilter = await harness.getApplicationFilter();
      const statusFilter = await harness.getStatusFilter();

      expect(apiFilter).toBeTruthy();
      expect(applicationFilter).toBeTruthy();
      expect(statusFilter).toBeTruthy();
      expect(await apiFilter.getTriggerText()).toBeTruthy();
    });

    it('should update status filter when selecting via harness', async () => {
      fixture.detectChanges();
      expectApplicationsList();
      expectSubscriptionsList(fakeSubscriptionResponse());
      await fixture.whenStable();
      await initHarness();

      // Flush subscription requests as they appear so harness is not blocked by loading state
      const selectPromise = harness.selectStatusFilter(['Accepted'], rootLoader);
      const flushInterval = setInterval(() => {
        const pending = httpTestingController.match(req => req.url.includes('/subscriptions'));
        pending.forEach(req => req.flush(fakeSubscriptionResponse()));
      }, 50);
      await selectPromise;
      clearInterval(flushInterval);
      fixture.detectChanges();

      expect(fixture.componentInstance.statusFilter.value).toContain(SubscriptionStatusEnum.ACCEPTED);
    }, 10000);

    it('should update application filter when selecting via harness', async () => {
      fixture.detectChanges();
      expectApplicationsList(fakeApplicationsResponse({ data: [fakeApplication({ id: 'app-1', name: 'App One' })] }));
      expectSubscriptionsList(fakeSubscriptionResponse());
      await fixture.whenStable();
      await initHarness();

      // Flush subscription requests as they appear so harness is not blocked by loading state
      const selectPromise = harness.selectApplicationFilter(0, rootLoader);
      const flushInterval = setInterval(() => {
        const pending = httpTestingController.match(req => req.url.includes('/subscriptions'));
        pending.forEach(req => req.flush(fakeSubscriptionResponse()));
      }, 50);
      await selectPromise;
      clearInterval(flushInterval);
      await fixture.whenStable();
      fixture.detectChanges();

      expect(fixture.componentInstance.applicationFilter.value).toContain('app-1');
    }, 10000);

    it('should update API filter when selecting via harness', async () => {
      TestBed.resetTestingModule();
      await TestBed.configureTestingModule({
        imports: [SubscriptionsComponent],
        providers: [
          provideHttpClient(),
          provideHttpClientTesting(),
          provideNoopAnimations(),
          provideRouter([]),
          {
            provide: ApiService,
            useValue: {
              search: () =>
                of({
                  data: [{ id: 'api-1', name: 'API One' }],
                  metadata: { pagination: { current_page: 1, total_pages: 1 } },
                }),
            },
          },
        ],
      }).compileComponents();

      const localFixture = TestBed.createComponent(SubscriptionsComponent);
      const localRootLoader = TestbedHarnessEnvironment.documentRootLoader(localFixture);
      const localHttpController = TestBed.inject(HttpTestingController);

      localFixture.detectChanges();
      localHttpController.expectOne(req => req.url.includes('/applications')).flush({ data: [] });
      // Use subscription data so hasSubscriptions() is true and filters (including API) are rendered
      localHttpController.expectOne(req => req.url.includes('/subscriptions')).flush(fakeSubscriptionResponse());
      await localFixture.whenStable();

      const localHarness = await TestbedHarnessEnvironment.harnessForFixture(localFixture, SubscriptionsComponentHarness);
      // Flush subscription requests as they appear so harness is not blocked by loading state
      const selectPromise = localHarness.selectApiFilter(0, localRootLoader);
      const flushInterval = setInterval(() => {
        const pending = localHttpController.match(req => req.url.includes('/subscriptions'));
        pending.forEach(req => req.flush(fakeSubscriptionResponse()));
      }, 50);
      await selectPromise;
      clearInterval(flushInterval);
      localFixture.detectChanges();

      expect(localFixture.componentInstance.apiFilter.value).toContain('api-1');
      localHttpController.verify();
    }, 10000);
  });

  describe('hasSubscriptions', () => {
    it('should return false when no data and no filters', async () => {
      fixture.detectChanges();
      expectApplicationsList();
      expectSubscriptionsList({ data: [], links: { self: '' }, metadata: {} });
      await fixture.whenStable();

      expect(fixture.componentInstance.hasSubscriptions()).toBe(false);
    });

    it('should return true when data exists', async () => {
      fixture.detectChanges();
      expectApplicationsList();
      expectSubscriptionsList(fakeSubscriptionResponse());
      await fixture.whenStable();

      expect(fixture.componentInstance.hasSubscriptions()).toBe(true);
    });
  });

  function expectSubscriptionsList(response: SubscriptionsResponse) {
    httpTestingController.expectOne(req => req.url.includes('/subscriptions')).flush(response);
  }

  function expectApplicationsList(applicationsResponse: ApplicationsResponse = { data: [] }) {
    httpTestingController.expectOne(req => req.url.includes('/applications')).flush(applicationsResponse);
  }
});
