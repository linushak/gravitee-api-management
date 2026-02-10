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
import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { rxResource, takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { ActivatedRoute, NavigationEnd, Router } from '@angular/router';
import { defer, merge, of } from 'rxjs';
import { debounceTime, distinctUntilChanged, filter, map, skip } from 'rxjs/operators';

import {
  DropdownSearchComponent,
  ResultsLoaderInput,
  ResultsLoaderOutput,
} from '../../../components/dropdown-search/dropdown-search.component';
import { LoaderComponent } from '../../../components/loader/loader.component';
import { PaginatedTableComponent, TableColumn } from '../../../components/paginated-table/paginated-table.component';
import { SubscriptionMetadata, SubscriptionStatusEnum } from '../../../entities/subscription';
import { ApiService } from '../../../services/api.service';
import { ApplicationService } from '../../../services/application.service';
import { SubscriptionService } from '../../../services/subscription.service';

@Component({
  selector: 'app-subscriptions',
  standalone: true,
  imports: [MatButton, ReactiveFormsModule, LoaderComponent, PaginatedTableComponent, DropdownSearchComponent],
  templateUrl: './subscriptions.component.html',
  styleUrl: './subscriptions.component.scss',
})
export default class SubscriptionsComponent {
  private subscriptionService = inject(SubscriptionService);
  private applicationService = inject(ApplicationService);
  private apiService = inject(ApiService);
  private router = inject(Router);
  private activatedRoute = inject(ActivatedRoute);
  private destroyRef = inject(DestroyRef);

  subscriptionStatusesList = Object.values(SubscriptionStatusEnum);
  statusOptions = this.subscriptionStatusesList.map(status => ({
    value: status,
    label: this.toTitleCase(status),
  }));
  tableColumns: TableColumn[] = [
    { id: 'api', label: 'Subscribed API' },
    { id: 'plan', label: 'Plan' },
    { id: 'application', label: 'Application' },
    { id: 'created_at', label: 'Created', type: 'date' },
    { id: 'status', label: 'Status' },
  ];

  // Form controls for filters
  apiFilter = new FormControl<string[] | null>(null);
  applicationFilter = new FormControl<string[] | null>(null);
  statusFilter = new FormControl<SubscriptionStatusEnum[] | null>([]);

  // Pagination state
  pageSize = signal<number>(10);
  currentPage = signal<number>(1);

  // Available options for filters
  private availableApplicationsResource = rxResource({
    stream: () => this.applicationService.list(1, -1),
  });
  availableApplications = computed(() => this.availableApplicationsResource.value()?.data ?? []);
  applicationOptions = computed(() =>
    (this.availableApplications() ?? []).map(app => ({
      value: app.id,
      label: app.name,
    })),
  );

  private apiFilterSignal = this.createFilterSignal(this.apiFilter, [] as string[]);
  private applicationFilterSignal = this.createFilterSignal(this.applicationFilter, [] as string[]);
  private statusFilterSignal = this.createFilterSignal(this.statusFilter, [] as SubscriptionStatusEnum[]);

  isLoadingSubscriptions = computed(() => this.subscriptionsResource.isLoading());

  filters = computed(() => {
    const apiIds = this.apiFilterSignal();
    const applicationIds = this.applicationFilterSignal();
    const statuses = this.statusFilterSignal();
    return {
      apiIds: apiIds?.length ? apiIds : undefined,
      applicationIds: applicationIds?.length ? applicationIds : undefined,
      statuses: statuses?.length ? statuses : null,
      size: this.pageSize(),
      page: this.currentPage(),
    };
  });

  subscriptionsResource = rxResource({
    params: () => this.filters(),
    stream: ({ params }) => this.subscriptionService.list(params),
  });

  subscriptionsList = computed(() => this.subscriptionsResource.value());

  totalElements = computed(() => {
    const response = this.subscriptionsList();
    return response?.metadata?.['paginateMetaData']?.totalElements ?? response?.data?.length ?? 0;
  });

  hasSubscriptions = computed(() => {
    const response = this.subscriptionsList();
    const apiIds = this.apiFilterSignal();
    const applicationIds = this.applicationFilterSignal();
    const statuses = this.statusFilterSignal();
    const isFiltered = (apiIds?.length ?? 0) > 0 || (applicationIds?.length ?? 0) > 0 || (statuses?.length ?? 0) > 0;

    if (this.isLoadingSubscriptions()) {
      return true;
    }

    if (!isFiltered) {
      return (response?.data?.length ?? 0) > 0 || this.totalElements() > 0;
    }
    return true;
  });

  rows = computed(() => {
    const response = this.subscriptionsList();
    if (!response?.data) {
      return [];
    }

    return response.data.map(sub => ({
      id: sub.id,
      api: this.retrieveMetadataName(sub.api, response.metadata),
      plan: this.retrieveMetadataName(sub.plan, response.metadata),
      application: this.retrieveMetadataName(sub.application, response.metadata),
      created_at: sub.created_at ?? '',
      status: this.toTitleCase(sub.status),
    }));
  });

  constructor() {
    this.setupUrlSync();
  }

  apiResultsLoader = ({ searchTerm, page }: ResultsLoaderInput) =>
    this.apiService.search(page, 'all', searchTerm ?? '', 10).pipe(
      map(
        (response): ResultsLoaderOutput => ({
          data: (response.data ?? []).map(api => ({ value: api.id, label: api.name })),
          hasNextPage: (response.metadata?.pagination?.current_page ?? 1) < (response.metadata?.pagination?.total_pages ?? 1),
        }),
      ),
    );

  retrieveMetadataName(id: string, metadata?: SubscriptionMetadata): string {
    return metadata?.[id]?.name ?? id;
  }

  onPageChange(page: number): void {
    this.router.navigate([], {
      relativeTo: this.activatedRoute,
      queryParams: { page },
      queryParamsHandling: 'merge',
    });
  }

  onPageSizeChange(size: number): void {
    this.router.navigate([], {
      relativeTo: this.activatedRoute,
      queryParams: { size, page: 1 },
      queryParamsHandling: 'merge',
    });
  }

  clearFilters(): void {
    this.router.navigate([], {
      relativeTo: this.activatedRoute,
      queryParams: {
        apiIds: null,
        applicationIds: null,
        statuses: null,
        page: 1,
      },
      queryParamsHandling: 'merge',
    });
  }

  private setupUrlSync() {
    this.applyQueryParamsFromUrl();
    this.router.events
      .pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => this.applyQueryParamsFromUrl());

    toObservable(this.filters)
      .pipe(
        skip(1),
        debounceTime(0),
        distinctUntilChanged((prev, curr) => JSON.stringify(prev) === JSON.stringify(curr)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(filters => {
        this.router.navigate([], {
          relativeTo: this.activatedRoute,
          queryParams: {
            apiIds: filters.apiIds,
            applicationIds: filters.applicationIds,
            statuses: filters.statuses,
            page: filters.page,
            size: filters.size,
          },
          queryParamsHandling: 'merge',
          replaceUrl: true,
        });
      });

    this.activatedRoute.queryParams.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      this.applyQueryParamsToForm(params);
    });
  }

  private applyQueryParamsFromUrl() {
    const urlTree = this.router.parseUrl(this.router.url);
    this.applyQueryParamsToForm(urlTree.queryParams);
  }

  private applyQueryParamsToForm(params: Record<string, unknown>) {
    if (params['apiIds']) {
      const apiIds = Array.isArray(params['apiIds']) ? params['apiIds'] : [params['apiIds']];
      this.apiFilter.setValue(apiIds as string[], { emitEvent: true });
    } else {
      this.apiFilter.setValue(null, { emitEvent: true });
    }

    if (params['applicationIds']) {
      const applicationIds = Array.isArray(params['applicationIds']) ? params['applicationIds'] : [params['applicationIds']];
      this.applicationFilter.setValue(applicationIds as string[], { emitEvent: true });
    } else {
      this.applicationFilter.setValue(null, { emitEvent: true });
    }

    if (params['statuses']) {
      const statuses = Array.isArray(params['statuses']) ? params['statuses'] : [params['statuses']];
      this.statusFilter.setValue(statuses as SubscriptionStatusEnum[], { emitEvent: true });
    } else {
      this.statusFilter.setValue([], { emitEvent: true });
    }

    if (params['page']) {
      this.currentPage.set(Number(params['page']));
    } else {
      this.currentPage.set(1);
    }

    if (params['size']) {
      this.pageSize.set(Number(params['size']));
    } else {
      this.pageSize.set(10);
    }
  }

  private toTitleCase(value: string): string {
    return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
  }

  private createFilterSignal<T>(control: FormControl<T>, initialValue: T) {
    return toSignal(
      merge(
        defer(() => of(control.value)),
        control.valueChanges,
      ).pipe(
        map(v => v ?? initialValue),
        distinctUntilChanged(),
      ),
      { initialValue },
    );
  }
}
