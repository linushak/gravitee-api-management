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
import { ApiV4 } from '../../../../../entities/management-api-v2';

export type EndpointRow = {
  endpointName: string;
  provider: string;
  modelName: string;
  alias?: string;
  inputPrice?: number;
  outputPrice?: number;
};

export type EndpointGroupDisplay = {
  name: string;
  loadBalancerType?: string;
  aliasMode: boolean;
  endpointRows: EndpointRow[];
};

export const toEndpointGroups = (api: ApiV4): EndpointGroupDisplay[] => {
  if (!api.endpointGroups) {
    return [];
  }

  return api.endpointGroups
    .filter(endpointGroup => endpointGroup.endpoints && endpointGroup.endpoints.length > 0)
    .map(endpointGroup => {
      const sharedConfig = endpointGroup.sharedConfiguration;
      const aliasMode = sharedConfig?.enableAliasMode === true;

      const endpointRows: EndpointRow[] = (endpointGroup.endpoints || []).flatMap(endpoint => {
        const config = endpoint.configuration;
        if (!config?.models?.length) {
          return [
            {
              endpointName: endpoint.name || 'Unnamed',
              provider: config?.provider || 'Unknown',
              modelName: '-',
            },
          ];
        }
        return config.models.map((model: any) => ({
          endpointName: endpoint.name || 'Unnamed',
          provider: config.provider || 'Unknown',
          modelName: model.name || '-',
          alias: model.alias || undefined,
          inputPrice: model.inputPrice,
          outputPrice: model.outputPrice,
        }));
      });

      return {
        name: endpointGroup.name,
        loadBalancerType: endpointGroup.loadBalancer?.type,
        aliasMode,
        endpointRows,
      };
    });
};
