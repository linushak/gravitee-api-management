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

import java.util.Map;

/**
 * Optional interface that endpoint connectors can implement to provide authentication
 * headers for health check probes.
 *
 * <p>When the health check service probes a non-HTTP endpoint (e.g., LLM proxy), it needs
 * to authenticate the probe request using the endpoint's configured credentials. Endpoint
 * connectors that implement this interface will have their authentication headers automatically
 * applied to health check requests.
 *
 * @author GraviteeSource Team
 */
public interface HealthCheckAuthProvider {
    /**
     * Returns authentication headers that should be applied to health check probe requests
     * for this endpoint.
     *
     * @return a map of header name to header value; empty map if no authentication is needed
     */
    Map<String, String> getHealthCheckAuthHeaders();
}
