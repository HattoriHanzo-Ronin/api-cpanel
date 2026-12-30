# Cpanel

Cpanel is a React and TypeScript web panel built with Vite.

## Development

Run `pnpm install` to install dependencies and `pnpm dev` to start Vite. Use the URL printed in the terminal.

## Project checks

- `pnpm lint` runs ESLint with the project's React and TypeScript rules.
- `pnpm format:check` checks formatting with Prettier.
- `pnpm format` applies the formatting defined in `.prettierrc`.
- `pnpm build` type-checks and builds the application.

See [the project conventions](ai-context.md) for coding and review guidelines.

## Logs

The viewer reads `/api/logs` through the authenticated Axios client. Select `main-api`, `api-spring`, `thumbnail-generator`, or `router-cpanel-service`, then a month, UTC date, optional exact event and level. The date catalog contains each day's complete list of events, independently of pagination. The API combines event and level filters, orders the matching records and returns up to ten entries per page. Changing either filter returns to page one. Numbered navigation, expandable context and errors, and JSON copying remain available.

Updates use WebSocket notifications rather than browser polling. The panel creates a session through `/socket-sessions`, connects to `/events/<id>` and subscribes only to `logs`. Notifications for the selected service invalidate the available dates and visible page. Repeated versions are ignored; reconnection reloads visible resources because missed events are not replayed. Existing records remain visible when an update fails. Session renewal follows the API's `expiresAt` and remains active while the logs page is mounted, including when the tab is in the background. Browser suspension or timer throttling can still delay renewal; expired sessions are recreated. Recoverable disconnects use retries after one, two and three seconds, followed by fifteen-second recovery intervals. Socket limits and invalid or missing socket sessions are distinguished from authorization failures, including when the server closes with code `1008`. Leaving the screen or logging out closes the socket and deletes its session.

HTTP service versions (`Data-Version`) and quoted query versions (`ETag`) remain separate opaque strings. The query includes the service, date, page, level and event. The panel sends the received ETag unchanged when refreshing the same query and retains the current page on `304`, without parsing a body. API errors are displayed and unauthorized requests use the shared session renewal flow.

There is no filesystem access, local log directory configuration or Vite log middleware. The API owns log storage and change detection.

## Authentication

Configure `API_PROXY_TARGET` with the Spring API origin using [.env.example](.env.example). Development and preview proxy `/auth/web`, `/api/logs`, `/socket-sessions` and `/events` to that origin, including WebSocket upgrades for `/events`. This variable configures Vite and is not embedded in the browser build.

Serve the panel over HTTPS through your reverse proxy so the API's Secure, host-only cookies work. In production, serve `dist` with an SPA fallback for frontend routes and forward the same API paths to Spring on the panel's origin. Preserve Cookie, Set-Cookie and HTTPS forwarding headers; use HTTP/1.1 and forward Upgrade/Connection headers for `/events`. Permit idle WebSocket connections for the configured backend session lifetime. A static frontend server alone cannot answer API requests or notification connections.

The panel restores the session through CSRF initialization and refresh, keeps the user and CSRF token in memory, and sends cookies on API requests. Concurrent unauthorized operations submitted through `executeApiRequest` share one refresh and retry once. Login is required to open the administration routes. API authorization remains responsible for resource roles and scopes. The user payload is preserved as returned because the supplied contract does not define its fields.

`AppContextProvider` owns authentication and user state in React. `OperationProvider` injects implementations of the `ApiClient` and `AuthManager` interfaces and exposes `executeApiRequest` for authenticated operations, following the pattern used in file-explorer and mac-filter. `utils/api/impl/axios-api-client` implements the API endpoints as direct Axios calls wrapped by `executeRequest`. `utils/auth/impl/cookie-auth-manager` implements login, restoration and logout through the React authentication and user setters. Consumers depend on the interfaces, while concrete implementations stay in `impl` folders. The shared Axios instance sends cookies and adds CSRF headers through its request interceptor.

Run `node --experimental-strip-types --test tests/utils/auth/impl/cookie-auth-manager.test.ts tests/utils/api/impl/axios-api-client.test.ts tests/utils/log/impl/socket-log-subscription.test.ts` for API and session tests.
