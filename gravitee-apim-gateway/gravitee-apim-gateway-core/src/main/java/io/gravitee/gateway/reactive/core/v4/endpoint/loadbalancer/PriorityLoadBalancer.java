/*
 * Copyright © 2015 The Gravitee team (http://gravitee.io)
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
package io.gravitee.gateway.reactive.core.v4.endpoint.loadbalancer;

import io.gravitee.gateway.reactive.core.v4.endpoint.ManagedEndpoint;
import java.util.List;

/**
 * Priority-based load balancer that always returns the first endpoint in the list.
 * <p>
 * Endpoints are maintained in their original definition order (priority order).
 * Since unhealthy endpoints are removed from the active list by the health check service
 * via {@code EndpointManager.disable()}, {@code endpoints.get(0)} always returns the
 * highest-priority currently-healthy endpoint.
 * <p>
 * This strategy is designed for LLM proxy failover scenarios where the user configures
 * endpoints in a preferred order (e.g., primary region first, secondary region second)
 * and wants the gateway to always route to the highest-priority healthy endpoint
 * without distributing load across endpoints.
 *
 * @author GraviteeSource Team
 */
public class PriorityLoadBalancer extends AbstractLoadBalancerStrategy {

    public PriorityLoadBalancer(final List<ManagedEndpoint> endpoints) {
        super(endpoints);
    }

    @Override
    protected ManagedEndpoint getManagedEndpoint() {
        return endpoints.get(0);
    }
}
