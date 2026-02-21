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

import { Component, computed, effect, inject, OnDestroy, OnInit, Signal } from '@angular/core';
import { GioCardEmptyStateModule, GioLoaderModule } from '@gravitee/ui-particles-angular';
import { MatCardModule } from '@angular/material/card';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { combineLatest, Observable, of } from 'rxjs';
import { toSignal } from '@angular/core/rxjs-interop';
import { map, shareReplay, switchMap } from 'rxjs/operators';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { FormsModule } from '@angular/forms';

import { timeFrames } from '../../../../../shared/utils/timeFrameRanges';
import {
  ApiAnalyticsProxyFilterBarComponent,
  ApiAnalyticsProxyFilters,
} from '../components/api-analytics-proxy-filter-bar/api-analytics-proxy-filter-bar.component';
import { AggregationFields, AggregationTypes } from '../../../../../entities/management-api-v2/analytics/analyticsHistogram';
import {
  ApiAnalyticsWidgetComponent,
  ApiAnalyticsWidgetConfig,
  ApiAnalyticsWidgetType,
} from '../components/api-analytics-widget/api-analytics-widget.component';
import { ApiAnalyticsWidgetService, ApiAnalyticsWidgetUrlParamsData } from '../api-analytics-widget.service';
import { GioChartPieModule } from '../../../../../shared/components/gio-chart-pie/gio-chart-pie.module';
import { Stats } from '../../../../../entities/management-api-v2/analytics/analyticsStats';
import { ApiPlanV2Service } from '../../../../../services-ngx/api-plan-v2.service';
import { StatsUnitType } from '../../../../../shared/components/analytics-stats/analytics-stats.component';
import { ApiNavigationModule } from '../../../api-navigation/api-navigation.module';
import { MenuItemHeader } from '../../../api-navigation/MenuGroupItem';
import { ApiAnalyticsDashboardWidgetConfig } from '../api-analytics-proxy/api-analytics-proxy.component';
import { ApiAnalyticsV2Service } from '../../../../../services-ngx/api-analytics-v2.service';
import { GroupByResponse } from '../../../../../entities/management-api-v2/analytics/analyticsGroupBy';
import { EsFilter, toQuery } from '../../../../../shared/utils/esQuery';

interface QueryParamsBase {
  from?: string;
  to?: string;
  period?: string;
  httpStatuses?: string;
  plans?: string;
  applications?: string[];
  endpoints?: string;
  models?: string;
  providers?: string;
}

interface EndpointSuccessRow {
  endpoint: string;
  total: number;
  successRate: string;
}

@Component({
  selector: 'api-analytics-llm-proxy',
  imports: [
    CommonModule,
    MatCardModule,
    GioLoaderModule,
    GioCardEmptyStateModule,
    ApiAnalyticsProxyFilterBarComponent,
    ApiAnalyticsWidgetComponent,
    GioChartPieModule,
    ApiNavigationModule,
    MatButtonModule,
    MatFormFieldModule,
    MatSelectModule,
    FormsModule,
  ],
  templateUrl: './api-analytics-llm-proxy.component.html',
  styleUrl: './api-analytics-llm-proxy.component.scss',
})
export class ApiAnalyticsLlmProxyComponent implements OnInit, OnDestroy {
  private readonly apiId: string = this.activatedRoute.snapshot.params.apiId;
  private activatedRouteQueryParams = toSignal(this.activatedRoute.queryParams);
  private planService = inject(ApiPlanV2Service);
  private apiAnalyticsV2Service = inject(ApiAnalyticsV2Service);

  public topRowTransformed$: Observable<ApiAnalyticsWidgetConfig>[];
  public leftColumnTransformed$: Observable<ApiAnalyticsWidgetConfig>[];
  public rightColumnTransformed$: Observable<ApiAnalyticsWidgetConfig>[];
  public endpointSuccessData$: Observable<EndpointSuccessRow[]>;

  public activeFilters: Signal<ApiAnalyticsProxyFilters> = computed(() => this.mapQueryParamsToFilters(this.activatedRouteQueryParams()));

  public menuItemHeader: MenuItemHeader = {
    title: 'API Traffic',
  };

  public selectedEndpoints: string[] = [];
  public selectedModels: string[] = [];
  public selectedProviders: string[] = [];
  public availableEndpoints: string[] = [];
  public availableModels: string[] = [];
  public availableProviders: string[] = [];

  private topRowWidgets: ApiAnalyticsDashboardWidgetConfig[] = [
    {
      type: 'stats',
      apiId: this.apiId,
      title: 'Total Requests',
      statsKey: 'count',
      tooltip: '',
      statsField: 'gateway-response-time-ms',
      analyticsType: 'STATS',
    },
    {
      type: 'stats',
      apiId: this.apiId,
      title: 'Avg Response Time',
      statsKey: 'avg',
      statsUnit: 'ms',
      tooltip: '',
      statsField: 'gateway-response-time-ms',
      analyticsType: 'STATS',
    },
    {
      type: 'stats',
      apiId: this.apiId,
      title: 'Max Response Time',
      statsKey: 'max',
      statsUnit: 'ms',
      tooltip: '',
      statsField: 'gateway-response-time-ms',
      analyticsType: 'STATS',
    },
    {
      type: 'stats',
      apiId: this.apiId,
      title: 'Requests Per Second',
      statsKey: 'rps',
      tooltip: '',
      statsField: 'gateway-response-time-ms',
      analyticsType: 'STATS',
    },
  ];

  private leftColumnWidgets: ApiAnalyticsDashboardWidgetConfig[] = [
    {
      type: 'pie',
      apiId: this.apiId,
      title: 'Requests by Endpoint',
      tooltip: 'Distribution of requests across LLM endpoints',
      groupByField: 'additional-metrics.keyword_llm-proxy_endpoint',
      analyticsType: 'GROUP_BY',
      minHeight: 'medium',
    },
    {
      type: 'line',
      apiId: this.apiId,
      aggregations: [
        {
          type: AggregationTypes.FIELD,
          field: AggregationFields.LLM_PROXY_ENDPOINT,
        },
      ],
      title: 'Requests by Endpoint Over Time',
      tooltip: 'Request distribution across LLM endpoints over time',
      shouldSortBuckets: false,
      analyticsType: 'HISTOGRAM',
      minHeight: 'medium',
    },
    {
      type: 'line',
      apiId: this.apiId,
      aggregations: [
        {
          type: AggregationTypes.FIELD,
          field: AggregationFields.STATUS,
        },
      ],
      title: 'Response Status Over Time',
      tooltip: 'Breakdown of HTTP status codes (2xx, 4xx, 5xx) across time',
      shouldSortBuckets: true,
      analyticsType: 'HISTOGRAM',
      minHeight: 'medium',
    },
    {
      type: 'line',
      apiId: this.apiId,
      aggregations: [
        {
          type: AggregationTypes.AVG,
          field: AggregationFields.GATEWAY_RESPONSE_TIME_MS,
          label: 'Gateway Response Time',
        },
        {
          type: AggregationTypes.AVG,
          field: AggregationFields.ENDPOINT_RESPONSE_TIME_MS,
          label: 'Endpoint Response Time',
        },
      ],
      title: 'Response Time Over Time',
      tooltip: 'Measures response time for gateway and endpoint',
      shouldSortBuckets: false,
      analyticsType: 'HISTOGRAM',
      minHeight: 'medium',
    },
  ];

  private rightColumnWidgets: ApiAnalyticsDashboardWidgetConfig[] = [
    {
      type: 'table',
      apiId: this.apiId,
      title: 'Top Models',
      tooltip: 'Models ranked by total API calls',
      shouldSortBuckets: false,
      groupByField: 'additional-metrics.keyword_llm-proxy_model',
      analyticsType: 'GROUP_BY',
      orderBy: '-count:_count',
      isClickable: false,
      tableData: {
        columns: [
          { label: 'Model', dataType: 'string' },
          { label: 'Requests', dataType: 'number' },
        ],
      },
    },
    {
      type: 'table',
      apiId: this.apiId,
      title: 'Top Providers',
      tooltip: 'Providers ranked by total API calls',
      shouldSortBuckets: false,
      groupByField: 'additional-metrics.keyword_llm-proxy_provider',
      analyticsType: 'GROUP_BY',
      orderBy: '-count:_count',
      isClickable: false,
      tableData: {
        columns: [
          { label: 'Provider', dataType: 'string' },
          { label: 'Requests', dataType: 'number' },
        ],
      },
    },
    {
      type: 'table',
      apiId: this.apiId,
      title: 'Top Applications',
      tooltip: 'Applications ranked by total API calls',
      shouldSortBuckets: false,
      groupByField: 'application-id',
      analyticsType: 'GROUP_BY',
      orderBy: '-count:_count',
      isClickable: true,
      relativePath: '../../../../applications',
      tableData: {
        columns: [
          { label: 'App', dataType: 'string' },
          { label: 'Requests', dataType: 'number' },
        ],
      },
    },
    {
      type: 'table',
      apiId: this.apiId,
      title: 'Top API Plans',
      tooltip: 'Distribution of hits across API plans',
      shouldSortBuckets: false,
      groupByField: 'plan-id',
      analyticsType: 'GROUP_BY',
      orderBy: '-count:_count',
      isClickable: true,
      relativePath: '../../plans',
      tableData: {
        columns: [
          { label: 'Plan', dataType: 'string' },
          { label: 'Usage Count', dataType: 'number' },
        ],
      },
    },
  ];

  apiPlans$ = this.planService
    .list(this.activatedRoute.snapshot.params.apiId, undefined, ['PUBLISHED', 'DEPRECATED', 'CLOSED'], undefined, undefined, 1, 9999)
    .pipe(
      map(plans => plans.data),
      shareReplay(1),
    );

  constructor(
    private readonly activatedRoute: ActivatedRoute,
    private readonly router: Router,
    private readonly apiAnalyticsWidgetService: ApiAnalyticsWidgetService,
  ) {
    effect(() => {
      this.apiAnalyticsWidgetService.setUrlParamsData(this.mapQueryParamsToUrlParamsData(this.activatedRouteQueryParams()));
    });
  }

  ngOnInit(): void {
    this.topRowTransformed$ = this.topRowWidgets.map(widgetConfig => {
      return this.apiAnalyticsWidgetService.getApiAnalyticsWidgetConfig$(widgetConfig);
    });

    this.leftColumnTransformed$ = this.leftColumnWidgets.map(widgetConfig => {
      return this.apiAnalyticsWidgetService.getApiAnalyticsWidgetConfig$(widgetConfig);
    });

    this.rightColumnTransformed$ = this.rightColumnWidgets.map(widgetConfig => {
      return this.apiAnalyticsWidgetService.getApiAnalyticsWidgetConfig$(widgetConfig);
    });

    this.endpointSuccessData$ = this.apiAnalyticsWidgetService.urlParamsData$().pipe(
      switchMap(urlParams => this.computeEndpointSuccessRates(urlParams)),
      shareReplay(1),
    );

    this.loadFilterOptions();
  }

  onFiltersChange(filters: ApiAnalyticsProxyFilters): void {
    this.updateQueryParamsFromFilters(filters);
  }

  onRefreshFilters(): void {
    this.apiAnalyticsWidgetService.setUrlParamsData(this.mapQueryParamsToUrlParamsData(this.activeFilters()));
    this.loadFilterOptions();
  }

  onLlmFilterChange(): void {
    const params = this.activatedRouteQueryParams() as QueryParamsBase;
    const queryParams: Record<string, any> = { ...params };
    queryParams.endpoints = this.selectedEndpoints.length ? this.selectedEndpoints.join(',') : null;
    queryParams.models = this.selectedModels.length ? this.selectedModels.join(',') : null;
    queryParams.providers = this.selectedProviders.length ? this.selectedProviders.join(',') : null;
    this.router.navigate([], { queryParams, queryParamsHandling: 'merge' });
  }

  ngOnDestroy(): void {
    this.apiAnalyticsWidgetService.clearStatsCache();
  }

  navigateToLogs(): void {
    const queryParams = this.activatedRoute.snapshot.queryParams;

    const queryParamsForLogs = {
      from: this.getFromAndToTimestamps(queryParams).fromTimestamp,
      to: this.getFromAndToTimestamps(queryParams).toTimestamp,
      statuses: queryParams.httpStatuses,
      planIds: queryParams.plans,
      applicationIds: queryParams.applications,
    };

    this.router.navigate(['../runtime-logs'], {
      relativeTo: this.activatedRoute,
      queryParams: queryParamsForLogs,
    });
  }

  private loadFilterOptions(): void {
    const urlParams = this.mapQueryParamsToUrlParamsData(this.activatedRouteQueryParams());
    if (!urlParams.timeRangeParams) return;

    const baseQuery = this.buildBaseQuery(urlParams);
    const baseParams: any = { field: '', order: '-count:_count' };
    if (baseQuery) {
      baseParams.query = baseQuery;
    }

    this.apiAnalyticsV2Service
      .getGroupBy(this.apiId, urlParams.timeRangeParams, {
        ...baseParams,
        field: 'additional-metrics.keyword_llm-proxy_endpoint',
      })
      .subscribe(res => {
        this.availableEndpoints = Object.keys(res.values).map(k => res.metadata[k]?.name || k);
      });

    this.apiAnalyticsV2Service
      .getGroupBy(this.apiId, urlParams.timeRangeParams, {
        ...baseParams,
        field: 'additional-metrics.keyword_llm-proxy_model',
      })
      .subscribe(res => {
        this.availableModels = Object.keys(res.values).map(k => res.metadata[k]?.name || k);
      });

    this.apiAnalyticsV2Service
      .getGroupBy(this.apiId, urlParams.timeRangeParams, {
        ...baseParams,
        field: 'additional-metrics.keyword_llm-proxy_provider',
      })
      .subscribe(res => {
        this.availableProviders = Object.keys(res.values).map(k => res.metadata[k]?.name || k);
      });
  }

  private computeEndpointSuccessRates(urlParams: ApiAnalyticsWidgetUrlParamsData): Observable<EndpointSuccessRow[]> {
    if (!urlParams.timeRangeParams) return of([]);

    const baseQuery = this.buildBaseQuery(urlParams);
    const baseParams: any = { order: '-count:_count' };
    if (baseQuery) {
      baseParams.query = baseQuery;
    }

    return combineLatest([
      this.apiAnalyticsV2Service.getGroupBy(this.apiId, urlParams.timeRangeParams, {
        ...baseParams,
        field: 'additional-metrics.keyword_llm-proxy_endpoint',
      }),
      this.apiAnalyticsV2Service.getGroupBy(this.apiId, urlParams.timeRangeParams, {
        ...baseParams,
        field: 'additional-metrics.keyword_llm-proxy_failed-endpoint',
      }),
    ]).pipe(
      map(([successResponse, failureResponse]: [GroupByResponse, GroupByResponse]) => {
        const allEndpoints = new Set([
          ...Object.keys(successResponse.values),
          ...Object.keys(failureResponse.values),
        ]);

        return Array.from(allEndpoints)
          .map(key => {
            const successes = successResponse.values[key] || 0;
            const failures = failureResponse.values[key] || 0;
            const total = successes + failures;
            const rate = total > 0 ? (successes / total) * 100 : 0;
            const name =
              successResponse.metadata[key]?.name || failureResponse.metadata[key]?.name || key;
            return { endpoint: name, total, successRate: rate.toFixed(1) + '%' };
          })
          .filter(row => row.total > 0)
          .sort((a, b) => b.total - a.total);
      }),
    );
  }

  private buildBaseQuery(urlParams: ApiAnalyticsWidgetUrlParamsData): string | null {
    const filters: EsFilter[] = [];
    if (urlParams.httpStatuses?.length) {
      filters.push({ type: 'isin', field: 'status', values: urlParams.httpStatuses });
    }
    if (urlParams.plans?.length) {
      filters.push({ type: 'isin', field: 'plan-id', values: urlParams.plans });
    }
    if (urlParams.applications?.length) {
      filters.push({ type: 'isin', field: 'application-id', values: urlParams.applications });
    }
    if (urlParams.additionalFilters?.length) {
      filters.push(...urlParams.additionalFilters);
    }
    return toQuery(filters);
  }

  private updateQueryParamsFromFilters(filters: ApiAnalyticsProxyFilters): void {
    const queryParams = this.createQueryParamsFromFilters(filters);
    this.router.navigate([], {
      queryParams,
      queryParamsHandling: 'replace',
    });
  }

  private createQueryParamsFromFilters(filters: ApiAnalyticsProxyFilters): Record<string, any> {
    const params: Record<string, any> = {};

    if (filters.period === 'custom' && filters.from && filters.to) {
      params.from = filters.from;
      params.to = filters.to;
      params.period = 'custom';
    } else {
      params.period = filters.period;
    }

    if (filters.httpStatuses?.length) {
      params.httpStatuses = filters.httpStatuses.join(',');
    }

    if (filters.plans?.length) {
      params.plans = filters.plans.join(',');
    }

    if (filters.applications?.length) {
      params.applications = filters.applications.join(',');
    }

    if (this.selectedEndpoints.length) {
      params.endpoints = this.selectedEndpoints.join(',');
    }
    if (this.selectedModels.length) {
      params.models = this.selectedModels.join(',');
    }
    if (this.selectedProviders.length) {
      params.providers = this.selectedProviders.join(',');
    }

    return params;
  }

  private mapQueryParamsToUrlParamsData(queryParams: unknown): ApiAnalyticsWidgetUrlParamsData {
    const params = queryParams as QueryParamsBase;
    const normalizedPeriod = params.period || '1d';
    const filters = this.getFilterFields(params);
    const additionalFilters = this.buildLlmFilters(params);

    if (normalizedPeriod === 'custom' && params.from && params.to) {
      return <ApiAnalyticsWidgetUrlParamsData>{
        timeRangeParams: {
          from: +params.from,
          to: +params.to,
          interval: this.calculateCustomInterval(+params.from, +params.to),
        },
        ...filters,
        additionalFilters,
      };
    }

    const timeFrame = timeFrames.find(tf => tf.id === normalizedPeriod) || timeFrames.find(tf => tf.id === '1d');
    return {
      timeRangeParams: timeFrame.timeFrameRangesParams(),
      ...filters,
      additionalFilters,
    };
  }

  private mapQueryParamsToFilters(queryParams: unknown): ApiAnalyticsProxyFilters {
    const params = queryParams as QueryParamsBase;
    const normalizedPeriod = params.period || '1d';
    const filters = this.getFilterFields(params);

    this.selectedEndpoints = this.processFilter(params.endpoints) || [];
    this.selectedModels = this.processFilter(params.models) || [];
    this.selectedProviders = this.processFilter(params.providers) || [];

    if (normalizedPeriod === 'custom' && params.from && params.to) {
      return <ApiAnalyticsProxyFilters>{
        period: normalizedPeriod,
        from: +params.from,
        to: +params.to,
        ...filters,
      };
    }

    return {
      period: normalizedPeriod,
      from: null,
      to: null,
      ...filters,
    };
  }

  private buildLlmFilters(params: QueryParamsBase): EsFilter[] {
    const filters: EsFilter[] = [];
    const endpoints = this.processFilter(params.endpoints);
    const models = this.processFilter(params.models);
    const providers = this.processFilter(params.providers);

    if (endpoints?.length) {
      filters.push({ type: 'isin', field: 'additional-metrics.keyword_llm-proxy_endpoint', values: endpoints });
    }
    if (models?.length) {
      filters.push({ type: 'isin', field: 'additional-metrics.keyword_llm-proxy_model', values: models });
    }
    if (providers?.length) {
      filters.push({ type: 'isin', field: 'additional-metrics.keyword_llm-proxy_provider', values: providers });
    }
    return filters;
  }

  private getFilterFields(queryParams: QueryParamsBase) {
    return {
      httpStatuses: this.processFilter(queryParams.httpStatuses),
      plans: this.processFilter(queryParams.plans),
      applications: this.processFilter(queryParams.applications),
    };
  }

  private processFilter(value: string | string[] | undefined): string[] | undefined {
    if (value === undefined || value === null) {
      return undefined;
    }
    return Array.isArray(value) ? value : value.split(',');
  }

  private calculateCustomInterval(from: number, to: number, nbValuesByBucket = 30): number {
    const range: number = to - from;
    return Math.floor(range / nbValuesByBucket);
  }

  private getFromAndToTimestamps(queryParams: any) {
    let fromTimestamp: number;
    let toTimestamp: number;
    if (queryParams.period === 'custom' && queryParams.from && queryParams.to) {
      fromTimestamp = +queryParams.from;
      toTimestamp = +queryParams.to;
    } else {
      const timeFrame = timeFrames.find(tf => tf.id === queryParams.period);
      const timeRangeParams = timeFrame.timeFrameRangesParams();
      fromTimestamp = timeRangeParams.from;
      toTimestamp = timeRangeParams.to;
    }
    return { fromTimestamp, toTimestamp };
  }
}
