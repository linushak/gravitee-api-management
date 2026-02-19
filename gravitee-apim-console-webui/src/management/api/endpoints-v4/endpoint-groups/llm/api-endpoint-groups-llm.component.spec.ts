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
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { HttpTestingController } from '@angular/common/http/testing';
import { MatIconTestingModule } from '@angular/material/icon/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { InteractivityChecker } from '@angular/cdk/a11y';
import { ActivatedRoute } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { MatCardModule } from '@angular/material/card';
import { GioIconsModule, GioLicenseTestingModule, LICENSE_CONFIGURATION_TESTING, GioLicenseService } from '@gravitee/ui-particles-angular';
import { MatButtonModule } from '@angular/material/button';
import { MatTableModule } from '@angular/material/table';
import { MatIconModule } from '@angular/material/icon';
import { MatDialogModule } from '@angular/material/dialog';

import { ApiEndpointGroupsLlmComponent } from './api-endpoint-groups-llm.component';
import { ApiEndpointGroupsLlmHarness } from './api-endpoint-groups-llm.harness';

import { CONSTANTS_TESTING, GioTestingModule } from '../../../../../shared/testing';
import { ApiV4, fakeApiV4, fakeConnectorPlugin } from '../../../../../entities/management-api-v2';
import { SnackBarService } from '../../../../../services-ngx/snack-bar.service';
import { ApiV2Service } from '../../../../../services-ngx/api-v2.service';
import { GioTestingPermission, GioTestingPermissionProvider } from '../../../../../shared/components/gio-permission/gio-permission.service';
import { ConnectorPluginsV2Service } from '../../../../../services-ngx/connector-plugins-v2.service';
import { IconService } from '../../../../../services-ngx/icon.service';
import { GioPermissionModule } from '../../../../../shared/components/gio-permission/gio-permission.module';
import { GioLicenseBannerModule } from '../../../../../shared/components/gio-license-banner/gio-license-banner.module';

describe('ApiEndpointGroupsLlmComponent', () => {
  const API_ID = 'api-id';
  let fixture: ComponentFixture<ApiEndpointGroupsLlmComponent>;
  let componentHarness: ApiEndpointGroupsLlmHarness;
  let httpTestingController: HttpTestingController;

  const initComponent = async (
    api: ApiV4,
    permissions: GioTestingPermission = ['api-definition-r', 'api-definition-u', 'api-definition-d'],
  ) => {
    await TestBed.configureTestingModule({
      declarations: [ApiEndpointGroupsLlmComponent],
      imports: [
        NoopAnimationsModule,
        GioTestingModule,
        MatIconTestingModule,
        GioPermissionModule,
        GioLicenseBannerModule,
        GioLicenseTestingModule,
        MatCardModule,
        MatButtonModule,
        MatTableModule,
        MatIconModule,
        GioIconsModule,
        MatDialogModule,
        RouterTestingModule,
      ],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              params: { apiId: API_ID },
            },
          },
        },
        {
          provide: GioTestingPermissionProvider,
          useValue: permissions,
        },
        {
          provide: 'LicenseConfiguration',
          useValue: LICENSE_CONFIGURATION_TESTING,
        },
        SnackBarService,
        IconService,
        GioLicenseService,
        ApiV2Service,
        ConnectorPluginsV2Service,
      ],
    })
      .overrideProvider(InteractivityChecker, {
        useValue: {
          isFocusable: () => true,
          isTabbable: () => true,
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(ApiEndpointGroupsLlmComponent);
    fixture.componentRef.setInput('api', api);
    httpTestingController = TestBed.inject(HttpTestingController);
    componentHarness = await TestbedHarnessEnvironment.harnessForFixture(fixture, ApiEndpointGroupsLlmHarness);

    fixture.detectChanges();

    expectEndpointsGetRequest();
    expectLicenseGetRequest();
  };

  afterEach(() => {
    jest.clearAllMocks();
    if (httpTestingController) {
      httpTestingController.verify();
    }
  });

  describe('table display tests', () => {
    it('should display endpoint group cards correctly', async () => {
      const apiV4 = fakeApiV4({
        id: API_ID,
        endpointGroups: [
          {
            name: 'Azure',
            type: 'llm',
            loadBalancer: { type: 'PRIORITY' },
            endpoints: [
              {
                name: 'US East',
                type: 'llm-proxy',
                configuration: {
                  provider: 'OPEN_AI_COMPATIBLE',
                  models: [{ name: 'gpt-4o-standard', inputPrice: 1.0, outputPrice: 1.0 }],
                },
              },
              {
                name: 'EU West',
                type: 'llm-proxy',
                configuration: {
                  provider: 'OPEN_AI_COMPATIBLE',
                  models: [{ name: 'gpt-4o-standard', inputPrice: 1.0, outputPrice: 1.0 }],
                },
              },
            ],
          },
          {
            name: 'Anthropic',
            type: 'llm',
            endpoints: [
              {
                name: 'Anthropic Endpoint',
                type: 'llm-proxy',
                configuration: {
                  provider: 'ANTHROPIC',
                  models: [{ name: 'claude-sonnet-4-20250514', inputPrice: 3.0, outputPrice: 15.0 }],
                },
              },
            ],
          },
        ],
      });

      await initComponent(apiV4);

      expect(await componentHarness.getProviderCards()).toBe(2);
      expect(await componentHarness.getProviderName(0)).toBe('Azure');
      expect(await componentHarness.getProviderName(1)).toBe('Anthropic');
    });

    it('should display endpoint rows with provider and model for each endpoint', async () => {
      const apiV4 = fakeApiV4({
        id: API_ID,
        endpointGroups: [
          {
            name: 'Multi-Provider Group',
            type: 'llm',
            loadBalancer: { type: 'PRIORITY' },
            endpoints: [
              {
                name: 'Azure US',
                type: 'llm-proxy',
                configuration: {
                  provider: 'OPEN_AI_COMPATIBLE',
                  models: [{ name: 'gpt-4o', inputPrice: 2.5, outputPrice: 10.0 }],
                },
              },
              {
                name: 'Anthropic EU',
                type: 'llm-proxy',
                configuration: {
                  provider: 'ANTHROPIC',
                  models: [{ name: 'claude-sonnet-4-20250514', inputPrice: 3.0, outputPrice: 15.0 }],
                },
              },
            ],
          },
        ],
      });

      await initComponent(apiV4);

      const rows = await componentHarness.getEndpointsTableRows(0);
      expect(rows).toHaveLength(2);
      expect(rows[0][0]).toBe('Azure US');
      expect(rows[0][1]).toBe('OpenAI Compatible');
      expect(rows[0][2]).toBe('gpt-4o');
      expect(rows[1][0]).toBe('Anthropic EU');
      expect(rows[1][1]).toBe('Anthropic');
      expect(rows[1][2]).toBe('claude-sonnet-4-20250514');
    });

    it('should show alias column when alias is configured', async () => {
      const apiV4 = fakeApiV4({
        id: API_ID,
        endpointGroups: [
          {
            name: 'Gravitee',
            type: 'llm',
            sharedConfiguration: { enableAliasMode: true },
            loadBalancer: { type: 'PRIORITY' },
            endpoints: [
              {
                name: 'Azure Endpoint',
                type: 'llm-proxy',
                configuration: {
                  provider: 'OPEN_AI_COMPATIBLE',
                  models: [{ name: 'gpt-4o-standard', alias: 'premium', inputPrice: 2.5, outputPrice: 10.0 }],
                },
              },
            ],
          },
        ],
      });

      await initComponent(apiV4);

      const badges = await componentHarness.getBadges(0);
      expect(badges).toContain('Alias Mode');

      const rows = await componentHarness.getEndpointsTableRows(0);
      expect(rows[0][3]).toBe('premium');
    });

    it('should show load balancer badge', async () => {
      const apiV4 = fakeApiV4({
        id: API_ID,
        endpointGroups: [
          {
            name: 'Azure',
            type: 'llm',
            loadBalancer: { type: 'PRIORITY' },
            endpoints: [
              {
                name: 'Endpoint 1',
                type: 'llm-proxy',
                configuration: { provider: 'OPEN_AI_COMPATIBLE', models: [{ name: 'gpt-4o' }] },
              },
            ],
          },
        ],
      });

      await initComponent(apiV4);

      const badges = await componentHarness.getBadges(0);
      expect(badges).toContain('Priority LB');
    });
  });

  describe('action buttons tests', () => {
    it('should show edit button when user has update permission', async () => {
      const apiV4 = fakeApiV4({
        id: API_ID,
        endpointGroups: [
          {
            name: 'Group 1',
            type: 'llm',
            endpoints: [
              {
                name: 'Endpoint 1',
                type: 'llm-proxy',
                configuration: { provider: 'OPEN_AI_COMPATIBLE', models: [] },
              },
            ],
          },
          {
            name: 'Group 2',
            type: 'llm',
            endpoints: [
              {
                name: 'Endpoint 2',
                type: 'llm-proxy',
                configuration: { provider: 'ANTHROPIC', models: [] },
              },
            ],
          },
        ],
      });

      await initComponent(apiV4, ['api-definition-r', 'api-definition-u']);

      expect(await componentHarness.isEditButtonVisible(0)).toBe(true);
      expect(await componentHarness.isDeleteButtonVisible(0)).toBe(true);
    });

    it('should hide edit and delete buttons when user has no update permission', async () => {
      const apiV4 = fakeApiV4({
        id: API_ID,
        endpointGroups: [
          {
            name: 'Group 1',
            type: 'llm',
            endpoints: [
              {
                name: 'Endpoint 1',
                type: 'llm-proxy',
                configuration: { provider: 'OPEN_AI_COMPATIBLE', models: [] },
              },
            ],
          },
        ],
      });

      await initComponent(apiV4, ['api-definition-r']);

      expect(await componentHarness.isEditButtonVisible(0)).toBe(false);
      expect(await componentHarness.isDeleteButtonVisible(0)).toBe(false);
    });

    it('should show add endpoint group button when user has create permission', async () => {
      const apiV4 = fakeApiV4({
        id: API_ID,
        endpointGroups: [],
      });

      await initComponent(apiV4, ['api-definition-r', 'api-definition-u']);

      expect(await componentHarness.isAddProviderButtonVisible()).toBe(true);
    });

    it('should hide add endpoint group button when user has no create permission', async () => {
      const apiV4 = fakeApiV4({
        id: API_ID,
        endpointGroups: [],
      });

      await initComponent(apiV4, ['api-definition-r']);

      expect(await componentHarness.isAddProviderButtonVisible()).toBe(false);
    });
  });

  describe('delete flow tests', () => {
    it('should show delete button when there are multiple endpoint groups', async () => {
      const apiV4 = fakeApiV4({
        id: API_ID,
        endpointGroups: [
          {
            name: 'Group 1',
            type: 'llm',
            endpoints: [
              {
                name: 'Endpoint 1',
                type: 'llm-proxy',
                configuration: { provider: 'OPEN_AI_COMPATIBLE', models: [] },
              },
            ],
          },
          {
            name: 'Group 2',
            type: 'llm',
            endpoints: [
              {
                name: 'Endpoint 2',
                type: 'llm-proxy',
                configuration: { provider: 'ANTHROPIC', models: [] },
              },
            ],
          },
        ],
      });

      await initComponent(apiV4, ['api-definition-r', 'api-definition-u', 'api-definition-d']);

      expect(await componentHarness.getProviderCards()).toBe(2);
      expect(await componentHarness.isDeleteButtonVisible(0)).toBe(true);
      expect(await componentHarness.isDeleteButtonVisible(1)).toBe(true);
    });

    it('should not show delete button when there is only one endpoint group', async () => {
      const apiV4 = fakeApiV4({
        id: API_ID,
        endpointGroups: [
          {
            name: 'Group 1',
            type: 'llm',
            endpoints: [
              {
                name: 'Endpoint 1',
                type: 'llm-proxy',
                configuration: { provider: 'OPEN_AI_COMPATIBLE', models: [] },
              },
            ],
          },
        ],
      });

      await initComponent(apiV4, ['api-definition-r', 'api-definition-u', 'api-definition-d']);

      expect(await componentHarness.getProviderCards()).toBe(1);
      expect(await componentHarness.isDeleteButtonVisible(0)).toBe(false);
    });
  });

  function expectEndpointsGetRequest() {
    httpTestingController
      .expectOne({ url: `${CONSTANTS_TESTING.org.v2BaseURL}/plugins/endpoints`, method: 'GET' })
      .flush([fakeConnectorPlugin({ id: 'llm-proxy', name: 'LLM Proxy' })]);
    fixture.detectChanges();
  }

  function expectLicenseGetRequest() {
    const licenseReq = httpTestingController.match({ url: LICENSE_CONFIGURATION_TESTING.resourceURL, method: 'GET' });
    if (licenseReq.length > 0) {
      licenseReq[0].flush({});
    }
    fixture.detectChanges();
  }
});
