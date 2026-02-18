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

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

import io.gravitee.definition.model.v4.endpointgroup.Endpoint;
import io.gravitee.definition.model.v4.endpointgroup.EndpointGroup;
import io.gravitee.gateway.reactive.api.connector.endpoint.EndpointConnector;
import io.gravitee.gateway.reactive.core.v4.endpoint.DefaultManagedEndpoint;
import io.gravitee.gateway.reactive.core.v4.endpoint.DefaultManagedEndpointGroup;
import io.gravitee.gateway.reactive.core.v4.endpoint.ManagedEndpoint;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;

class PriorityLoadBalancerTest {

    @Test
    void shouldReturnNullWithEmptyEndpoints() {
        PriorityLoadBalancer cut = new PriorityLoadBalancer(List.of());
        ManagedEndpoint next = cut.next();
        assertThat(next).isNull();
    }

    @Test
    void shouldAlwaysReturnFirstEndpoint() {
        DefaultManagedEndpointGroup group = new DefaultManagedEndpointGroup(new EndpointGroup());
        List<ManagedEndpoint> endpoints = new ArrayList<>();
        for (int i = 0; i < 3; i++) {
            endpoints.add(new DefaultManagedEndpoint(new Endpoint(), group, mock(EndpointConnector.class), i));
        }

        PriorityLoadBalancer cut = new PriorityLoadBalancer(endpoints);

        // Should always return the first endpoint regardless of how many times called
        for (int i = 0; i < 10; i++) {
            ManagedEndpoint next = cut.next();
            assertThat(next).isNotNull();
            assertThat(next).isSameAs(endpoints.get(0));
        }
    }

    @Test
    void shouldReturnNextPriorityWhenFirstRemoved() {
        DefaultManagedEndpointGroup group = new DefaultManagedEndpointGroup(new EndpointGroup());
        List<ManagedEndpoint> endpoints = new ArrayList<>();
        for (int i = 0; i < 3; i++) {
            Endpoint ep = new Endpoint();
            ep.setName("endpoint-" + i);
            endpoints.add(new DefaultManagedEndpoint(ep, group, mock(EndpointConnector.class), i));
        }

        PriorityLoadBalancer cut = new PriorityLoadBalancer(endpoints);

        // Initially returns first
        assertThat(cut.next()).isSameAs(endpoints.get(0));

        // Remove the first endpoint (simulating health check disable)
        ManagedEndpoint removed = endpoints.remove(0);

        // Now should return what was second (now first)
        assertThat(cut.next()).isSameAs(endpoints.get(0));
        assertThat(cut.next().getDefinition().getName()).isEqualTo("endpoint-1");
    }

    @Test
    void shouldReturnSingleEndpoint() {
        DefaultManagedEndpointGroup group = new DefaultManagedEndpointGroup(new EndpointGroup());
        List<ManagedEndpoint> endpoints = new ArrayList<>();
        endpoints.add(new DefaultManagedEndpoint(new Endpoint(), group, mock(EndpointConnector.class), 0));

        PriorityLoadBalancer cut = new PriorityLoadBalancer(endpoints);
        assertThat(cut.next()).isSameAs(endpoints.get(0));
    }
}
