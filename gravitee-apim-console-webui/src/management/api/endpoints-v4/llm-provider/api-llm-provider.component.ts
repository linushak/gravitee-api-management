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
import { Component, DestroyRef, inject, OnInit } from '@angular/core';
import { catchError, map, switchMap, tap } from 'rxjs/operators';
import { combineLatest, EMPTY, of } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { GioFormJsonSchemaComponent, GioJsonSchema } from '@gravitee/ui-particles-angular';
import { FormArray, FormControl, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import { ApiV2Service } from '../../../../services-ngx/api-v2.service';
import { ApiV4, EndpointGroupV4, EndpointV4, EndpointV4Default, UpdateApiV4 } from '../../../../entities/management-api-v2';
import { LOAD_BALANCER_TYPES, LoadBalancerTypeEnum } from '../../../../entities/management-api-v2/api/loadBalancer';
import { ConnectorPluginsV2Service } from '../../../../services-ngx/connector-plugins-v2.service';
import { SnackBarService } from '../../../../services-ngx/snack-bar.service';
import { isEndpointNameUniqueAndDoesNotMatchDefaultValue } from '../api-endpoint-v4-unique-name';
import { GioPermissionService } from '../../../../shared/components/gio-permission/gio-permission.service';
import { ApiServicePluginsV2Service } from '../../../../services-ngx/apiservice-plugins-v2.service';
import { EndpointGroupHealthCheckFormType } from '../endpoint-group/api-endpoint-group.component';

interface EndpointForm {
  name: FormControl<string>;
  configuration: FormControl<any>;
  healthCheckOverride: FormControl<boolean>;
  healthCheckEnabled: FormControl<boolean>;
  healthCheckConfiguration: FormControl<any>;
}

@Component({
  selector: 'api-llm-provider',
  templateUrl: './api-llm-provider.component.html',
  styleUrls: ['./api-llm-provider.component.scss'],
  standalone: false,
})
export class ApiLlmProviderComponent implements OnInit {
  public static readonly LLM_HEALTH_CHECK = 'llm-health-check';

  private providerIndex: number | null = null;
  public provider: EndpointGroupV4 | null = null;
  public isEditMode = false;
  public isReadOnly = false;

  public generalForm = new FormGroup({
    name: new FormControl<string>('', { validators: [Validators.required, Validators.pattern(/^[^:]*$/)], nonNullable: true }),
    loadBalancerType: new FormControl<LoadBalancerTypeEnum>('ROUND_ROBIN', { nonNullable: true }),
  });

  public endpointsFormArray = new FormArray<FormGroup<EndpointForm>>([]);
  public sharedConfigForm = new FormControl<any>({}, { nonNullable: true });
  public healthCheckForm: EndpointGroupHealthCheckFormType;
  public healthCheckSchema: unknown;

  public providerSchema: { config: GioJsonSchema | null; sharedConfig: GioJsonSchema | null };
  public isLoading = false;
  public loadBalancerTypes = LOAD_BALANCER_TYPES;

  private api: ApiV4;

  private readonly router = inject(Router);
  private readonly activatedRoute = inject(ActivatedRoute);
  private readonly apiService = inject(ApiV2Service);
  private readonly connectorPluginsV2Service = inject(ConnectorPluginsV2Service);
  private readonly snackBarService = inject(SnackBarService);
  private readonly permissionService = inject(GioPermissionService);
  private readonly apiServicePluginsV2Service = inject(ApiServicePluginsV2Service);
  private readonly destroyRef: DestroyRef = inject(DestroyRef);

  public ngOnInit(): void {
    this.isLoading = true;
    const apiId = this.activatedRoute.snapshot.params.apiId;
    const providerIndexParam = this.activatedRoute.snapshot.params.providerIndex;

    this.isEditMode = providerIndexParam !== undefined && providerIndexParam !== null;
    if (this.isEditMode) {
      this.providerIndex = +providerIndexParam;
    }

    this.apiService
      .get(apiId)
      .pipe(
        switchMap(api => {
          this.api = api as ApiV4;
          const apiV4 = api as ApiV4;

          const isKubernetesOrigin = apiV4.definitionContext?.origin === 'KUBERNETES';
          const canUpdate = this.permissionService.hasAnyMatching(['api-definition-u']);
          this.isReadOnly = isKubernetesOrigin || !canUpdate;

          if (this.isEditMode && this.providerIndex !== null) {
            const endpointGroups = apiV4.endpointGroups || [];
            this.provider = endpointGroups[this.providerIndex];

            if (!this.provider) {
              this.snackBarService.error(`Provider at index [ ${this.providerIndex} ] does not exist.`);
              this.router.navigate(['../../'], { relativeTo: this.activatedRoute });
              return EMPTY;
            }
          }

          return combineLatest([
            this.connectorPluginsV2Service.getEndpointPluginSchema('llm-proxy'),
            this.connectorPluginsV2Service.getEndpointPluginSharedConfigurationSchema('llm-proxy'),
            this.apiServicePluginsV2Service.getApiServicePluginSchema(ApiLlmProviderComponent.LLM_HEALTH_CHECK).pipe(
              catchError(() => of(null)),
            ),
          ]);
        }),
        tap(([config, sharedConfig, healthCheckSchema]) => {
          this.providerSchema = {
            config: config && GioFormJsonSchemaComponent.isDisplayable(config) ? config : null,
            sharedConfig: sharedConfig && GioFormJsonSchemaComponent.isDisplayable(sharedConfig) ? sharedConfig : null,
          };
          this.healthCheckSchema = healthCheckSchema;
          this.setupForm();
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => (this.isLoading = false));
  }

  public addEndpoint(name?: string, config?: any, hcOverride?: boolean, hcEnabled?: boolean, hcConfig?: any): void {
    const groupName = this.generalForm.get('name').value || 'Provider';
    const index = this.endpointsFormArray.length + 1;
    const endpointForm = new FormGroup<EndpointForm>({
      name: new FormControl<string>(name ?? `${groupName} endpoint ${index}`, { nonNullable: true }),
      configuration: new FormControl<any>(config ?? {}, { nonNullable: true }),
      healthCheckOverride: new FormControl<boolean>(hcOverride ?? false, { nonNullable: true }),
      healthCheckEnabled: new FormControl<boolean>(hcEnabled ?? false, { nonNullable: true }),
      healthCheckConfiguration: new FormControl<any>(hcConfig ?? {}, { nonNullable: true }),
    });

    if (!endpointForm.controls.healthCheckOverride.value) {
      endpointForm.controls.healthCheckEnabled.disable({ emitEvent: false });
      endpointForm.controls.healthCheckConfiguration.disable({ emitEvent: false });
    }

    endpointForm.controls.healthCheckOverride.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(override => {
        if (override) {
          endpointForm.controls.healthCheckEnabled.enable({ emitEvent: false });
          if (endpointForm.controls.healthCheckEnabled.value) {
            endpointForm.controls.healthCheckConfiguration.enable({ emitEvent: false });
          }
        } else {
          endpointForm.controls.healthCheckEnabled.disable({ emitEvent: false });
          endpointForm.controls.healthCheckConfiguration.disable({ emitEvent: false });
        }
      });

    endpointForm.controls.healthCheckEnabled.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(enabled => {
        if (enabled && endpointForm.controls.healthCheckOverride.value) {
          endpointForm.controls.healthCheckConfiguration.enable({ emitEvent: false });
        } else {
          endpointForm.controls.healthCheckConfiguration.disable({ emitEvent: false });
        }
      });

    if (this.isReadOnly) {
      endpointForm.disable();
    }
    this.endpointsFormArray.push(endpointForm);
  }

  public removeEndpoint(index: number): void {
    if (this.endpointsFormArray.length > 1) {
      this.endpointsFormArray.removeAt(index);
    }
  }

  public onSave() {
    const name = this.generalForm.get('name').value.trim();
    const loadBalancerType = this.generalForm.get('loadBalancerType').value;
    const sharedConfiguration = this.sharedConfigForm.value || {};

    const endpoints: EndpointV4[] = this.endpointsFormArray.controls.map(ctrl => {
      const epBase: EndpointV4 = {
        ...EndpointV4Default.byTypeAndGroupName('llm-proxy', name),
        name: ctrl.get('name').value.trim(),
        configuration: ctrl.get('configuration').value || {},
        sharedConfigurationOverride: sharedConfiguration,
      };

      const hcOverride = ctrl.controls.healthCheckOverride.value;
      if (hcOverride) {
        const hcEnabled = ctrl.controls.healthCheckEnabled.value;
        epBase.services = {
          healthCheck: hcEnabled
            ? {
                enabled: true,
                type: ApiLlmProviderComponent.LLM_HEALTH_CHECK,
                configuration: ctrl.getRawValue().healthCheckConfiguration || {},
                overrideConfiguration: true,
              }
            : { enabled: false, overrideConfiguration: true },
        };
      }

      return epBase;
    });

    const isHealthCheckEnabled = this.healthCheckForm?.controls.enabled.value;

    this.apiService
      .get(this.api.id)
      .pipe(
        switchMap(api => {
          const apiV4 = api as ApiV4;
          const endpointGroup: EndpointGroupV4 = {
            ...(this.isEditMode && this.provider ? this.provider : {}),
            name,
            type: 'llm-proxy',
            loadBalancer: { type: loadBalancerType },
            endpoints,
            sharedConfiguration,
            ...(isHealthCheckEnabled
              ? {
                  services: {
                    healthCheck: {
                      enabled: true,
                      type: ApiLlmProviderComponent.LLM_HEALTH_CHECK,
                      configuration: this.healthCheckForm.getRawValue().configuration,
                      overrideConfiguration: false,
                    },
                  },
                }
              : { services: undefined }),
          };

          let updatedGroups: EndpointGroupV4[];
          if (this.isEditMode && this.providerIndex !== null) {
            updatedGroups = (apiV4.endpointGroups || []).map((g, i) => (i === this.providerIndex ? endpointGroup : g));
          } else {
            updatedGroups = [...(apiV4.endpointGroups || []), endpointGroup];
          }

          const updatedApi: UpdateApiV4 = { ...apiV4, endpointGroups: updatedGroups };
          return this.apiService.update(apiV4.id, updatedApi);
        }),
        catchError(({ error }) => {
          this.snackBarService.error(error?.message ?? 'An error occurred.');
          return EMPTY;
        }),
        map(() => {
          const successMessage = this.isEditMode ? 'Provider successfully updated!' : `Provider ${name} created!`;
          this.snackBarService.success(successMessage);
          this.router.navigate(['../../'], { relativeTo: this.activatedRoute });
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe();
  }

  public get formDirty(): boolean {
    return (
      this.generalForm.dirty ||
      this.endpointsFormArray.dirty ||
      this.sharedConfigForm.dirty ||
      (this.healthCheckForm?.dirty ?? false)
    );
  }

  public get formInvalid(): boolean {
    return this.generalForm.invalid || this.endpointsFormArray.controls.some(c => c.invalid);
  }

  private setupForm(): void {
    const nameControl = this.generalForm.get('name');
    const defaultValue = this.provider?.name || '';
    const uniqueValidator = isEndpointNameUniqueAndDoesNotMatchDefaultValue(this.api, defaultValue);
    if (uniqueValidator) {
      nameControl.addValidators(uniqueValidator);
      nameControl.updateValueAndValidity();
    }

    if (this.isEditMode && this.provider) {
      this.generalForm.patchValue({
        name: this.provider.name || '',
        loadBalancerType: (this.provider.loadBalancer?.type as LoadBalancerTypeEnum) ?? 'ROUND_ROBIN',
      });

      this.sharedConfigForm.setValue(this.provider.sharedConfiguration || {});

      const endpoints = this.provider.endpoints || [];
      this.endpointsFormArray.clear();
      for (const ep of endpoints) {
        const epHc = ep.services?.healthCheck;
        const hasOverride = epHc?.overrideConfiguration === true;
        this.addEndpoint(
          ep.name || '',
          ep.configuration || {},
          hasOverride,
          hasOverride ? (epHc?.enabled ?? false) : false,
          hasOverride ? (epHc?.configuration ?? {}) : {},
        );
      }
    }

    if (this.endpointsFormArray.length === 0) {
      this.addEndpoint();
    }

    this.healthCheckForm = new FormGroup({
      enabled: new FormControl({
        value: this.provider?.services?.healthCheck?.enabled ?? false,
        disabled: this.isReadOnly,
      }),
      configuration: new FormControl({
        value: this.provider?.services?.healthCheck?.configuration ?? {},
        disabled: this.isReadOnly,
      }),
    });

    this.healthCheckForm.controls.enabled.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(enabled => {
        if (enabled) {
          this.healthCheckForm.controls.configuration.enable({ emitEvent: false });
        } else {
          this.healthCheckForm.controls.configuration.disable({ emitEvent: false });
        }
      });

    if (!this.healthCheckForm.controls.enabled.value) {
      this.healthCheckForm.controls.configuration.disable({ emitEvent: false });
    }

    if (this.isReadOnly) {
      this.generalForm.disable();
      this.endpointsFormArray.disable();
      this.sharedConfigForm.disable();
    }
  }
}
