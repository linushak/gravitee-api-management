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
package io.gravitee.gateway.reactive.core.v4.endpoint;

import static java.util.UUID.randomUUID;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

import io.gravitee.definition.model.v4.endpointgroup.Endpoint;
import io.gravitee.definition.model.v4.endpointgroup.EndpointGroup;
import io.gravitee.gateway.reactive.api.connector.endpoint.EndpointConnector;
import java.util.ArrayList;
import org.junit.jupiter.api.Test;

/**
 * @author Jeoffrey HAEYAERT (jeoffrey.haeyaert at graviteesource.com)
 * @author GraviteeSource Team
 */
class DefaultManagedEndpointGroupTest {

    private static final String ENDPOINT_TYPE = "test";
    private static final String ENDPOINT_GROUP_CONFIG = "{ \"groupSharedConfig\": \"something\"}";
    private static final String ENDPOINT_CONFIG = "{ \"config\": \"something\"}";

    @Test
    void shouldReturnNullEndpointWhenNoEndpointInTheGroup() {
        final EndpointGroup endpointGroup = buildEndpointGroup();
        final ManagedEndpointGroup cut = new DefaultManagedEndpointGroup(endpointGroup);

        final ManagedEndpoint endpoint = cut.next();

        assertThat(endpoint).isNull();
    }

    @Test
    void shouldAddManagedEndpoint() {
        final EndpointGroup endpointGroup = buildEndpointGroup();
        final ManagedEndpointGroup cut = new DefaultManagedEndpointGroup(endpointGroup);

        final ManagedEndpoint managedEndpoint = mockManagedEndpoint(endpointGroup.getEndpoints().get(0), cut);
        cut.addManagedEndpoint(managedEndpoint);

        assertThat(cut.next()).isSameAs(managedEndpoint);
    }

    @Test
    void shouldAddSecondaryManagedEndpoint() {
        final EndpointGroup endpointGroup = buildEndpointGroup();
        final ManagedEndpointGroup cut = new DefaultManagedEndpointGroup(endpointGroup);

        final Endpoint endpoint = endpointGroup.getEndpoints().get(0);
        endpoint.setSecondary(true);
        final ManagedEndpoint managedEndpoint = mockManagedEndpoint(endpoint, cut);
        cut.addManagedEndpoint(managedEndpoint);

        assertThat(cut.next()).isSameAs(managedEndpoint);
    }

    @Test
    void shouldReturnPrimaryManagedEndpoint() {
        final EndpointGroup endpointGroup = buildEndpointGroup();
        final ManagedEndpointGroup cut = new DefaultManagedEndpointGroup(endpointGroup);

        final Endpoint primary = endpointGroup.getEndpoints().get(0);
        final Endpoint secondary = endpointGroup.getEndpoints().get(1);
        secondary.setSecondary(true);

        final ManagedEndpoint secondaryManagedEndpoint = mockManagedEndpoint(secondary, cut);
        cut.addManagedEndpoint(secondaryManagedEndpoint);

        final ManagedEndpoint primaryManagedEndpoint = mockManagedEndpoint(primary, cut);
        cut.addManagedEndpoint(primaryManagedEndpoint);

        assertThat(cut.next()).isSameAs(primaryManagedEndpoint);
    }

    @Test
    void shouldRemoveManagedEndpoints() {
        final EndpointGroup endpointGroup = buildEndpointGroup();
        final ManagedEndpointGroup cut = new DefaultManagedEndpointGroup(endpointGroup);

        final Endpoint primary = endpointGroup.getEndpoints().get(0);
        final Endpoint secondary = endpointGroup.getEndpoints().get(1);
        secondary.setSecondary(true);

        final ManagedEndpoint secondaryManagedEndpoint = mockManagedEndpoint(secondary, cut);
        cut.addManagedEndpoint(secondaryManagedEndpoint);

        final ManagedEndpoint primaryManagedEndpoint = mockManagedEndpoint(primary, cut);
        cut.addManagedEndpoint(primaryManagedEndpoint);

        assertThat(cut.next()).isSameAs(primaryManagedEndpoint);

        cut.removeManagedEndpoint(primary.getName());
        assertThat(cut.next()).isSameAs(secondaryManagedEndpoint);

        cut.removeManagedEndpoint(secondaryManagedEndpoint);
        assertThat(cut.next()).isNull();
    }

    private EndpointGroup buildEndpointGroup() {
        final EndpointGroup endpointGroup = new EndpointGroup();
        final ArrayList<Endpoint> endpoints = new ArrayList<>();

        endpointGroup.setName(randomUUID().toString());
        endpointGroup.setType(ENDPOINT_TYPE);
        endpointGroup.setEndpoints(endpoints);
        endpointGroup.setSharedConfiguration(ENDPOINT_GROUP_CONFIG);

        endpoints.add(buildEndpoint());
        endpoints.add(buildEndpoint());

        return endpointGroup;
    }

    private Endpoint buildEndpoint() {
        final Endpoint endpoint = new Endpoint();
        endpoint.setName(randomUUID().toString());
        endpoint.setType(ENDPOINT_TYPE);
        endpoint.setConfiguration(ENDPOINT_CONFIG);
        return endpoint;
    }

    @Test
    void shouldPreserveDefinitionOrderWhenReAddingEndpoint() {
        final EndpointGroup endpointGroup = buildEndpointGroup();
        final ManagedEndpointGroup cut = new DefaultManagedEndpointGroup(endpointGroup);

        final Endpoint ep0 = endpointGroup.getEndpoints().get(0);
        ep0.setName("primary");
        final Endpoint ep1 = endpointGroup.getEndpoints().get(1);
        ep1.setName("secondary");

        final ManagedEndpoint primary = mockManagedEndpoint(ep0, cut, 0);
        final ManagedEndpoint secondary = mockManagedEndpoint(ep1, cut, 1);

        cut.addManagedEndpoint(primary);
        cut.addManagedEndpoint(secondary);

        // Initially, primary is first
        assertThat(cut.next()).isSameAs(primary);

        // Remove primary (simulating health check disable)
        cut.removeManagedEndpoint(primary);

        // Now secondary is first
        assertThat(cut.next()).isSameAs(secondary);

        // Re-add primary (simulating health check recovery)
        cut.addManagedEndpoint(primary);

        // Primary should be back at position 0 (not appended to end)
        assertThat(cut.next()).isSameAs(primary);
    }

    @Test
    void shouldInsertInCorrectOrderWhenAddedOutOfSequence() {
        final EndpointGroup endpointGroup = buildEndpointGroup();
        final ManagedEndpointGroup cut = new DefaultManagedEndpointGroup(endpointGroup);

        final Endpoint ep0 = endpointGroup.getEndpoints().get(0);
        ep0.setName("first");
        final Endpoint ep1 = endpointGroup.getEndpoints().get(1);
        ep1.setName("second");

        // Add in reverse order
        final ManagedEndpoint second = mockManagedEndpoint(ep1, cut, 1);
        final ManagedEndpoint first = mockManagedEndpoint(ep0, cut, 0);

        cut.addManagedEndpoint(second);
        cut.addManagedEndpoint(first);

        // Despite adding in reverse, first (definitionOrder=0) should be at position 0
        assertThat(cut.next()).isSameAs(first);
    }

    private ManagedEndpoint mockManagedEndpoint(final Endpoint endpoint, final ManagedEndpointGroup group) {
        return new DefaultManagedEndpoint(endpoint, group, mock(EndpointConnector.class));
    }

    private ManagedEndpoint mockManagedEndpoint(final Endpoint endpoint, final ManagedEndpointGroup group, int definitionOrder) {
        return new DefaultManagedEndpoint(endpoint, group, mock(EndpointConnector.class), definitionOrder);
    }
}
