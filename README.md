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

## User administration

The existing list and details screens read real users through Axios and `executeApiRequest`. `/users/new` creates an account. Search matches username or UUID locally because the API returns the complete authorized list without pagination. Details use a direct user lookup, so links and reloads work independently of list state. The API response fields are `username`, `active`, `created_at`, `updated_at` and optional ACL arrays; there are no mock users or email fields.

A superadministrator has `ADMIN` in both roles and scope and can select multiple `ADMIN`, `FTP` and `NET` values. This includes editing their own functional roles and scope. The API's protected permissions remain protected: the UI disables removal of the own `ADMIN` role and an existing `ADMIN` scope value. The own status is read-only and never sent in a self update. Other changes remain subject to the API's authorization and validation responses.

Limited administrators receive the list already filtered by the API and do not see ACL editors. Their create requests omit roles and scope entirely so the API assigns inherited roles. The same visibility rules apply to individual lookups, including their own account being outside their administrative scope.

Updates contain only changed fields. A changed role set containing `ADMIN` includes scope; removing `ADMIN` from another account omits scope. The own password form uses `/users/password` with current and new passwords and accepts an empty `200` response. Passwords for other accounts use the general update. An incorrect current password is shown as a form error and does not trigger authentication renewal or logout. Validation details, including nested ACL paths, appear beside their fields.

Individual and multiple deletions require confirmation. Batch deletion calls the individual API endpoint and preserves failed accounts when only some operations succeed; conflicts such as historical FTP operations are shown. Own-account deletion is not silently prohibited: confirmation explains that it closes the session. Successful mutations refresh the list and details, and self edits also renew the authenticated identity to obtain current permissions.

Users subscribe to the `users` WebSocket entity. The shared `ResourceSubscription` contract and `SocketResourceSubscription` implementation provide the same renewal, retry and cleanup lifecycle for logs and users, with separate subscriptions so a limited administrator does not request log permissions. Notifications and reconnections reload the authorized list and open details.

### Own profile

`/profile` is the canonical editor for the authenticated account. Its entry in the administration list is marked as `Tu cuenta` and links to this route; direct navigation to `/users/<own-id>` also redirects there. The account menu opens the same screen and shared `UserForm`.

Every profile can submit its own username and password changes. A superadministrator retains the ACL editor and the same protected ADMIN rules as in administration. Regular users and limited administrators use their authenticated identity without calling the administrator-only user lookup. Status and dates are shown only when actual administrative details are available; no placeholder account metadata is fabricated. Self updates omit status, general password and unauthorized ACL fields. Password changes remain a separate request with current and new passwords. The API remains responsible for authorization and any rejection is displayed.

The profile refreshes its authenticated identity after a successful username or ACL change. Superadministrators also receive live user updates and retain the confirmed own-account deletion action. Other profiles are not subscribed to resources they cannot read.

The identifier and available creation/modification dates appear as read-only text above the editable fields. A separator distinguishes this metadata from account status and editing, and field labels remain above their controls.

The user list reserves two columns at container widths of at least 1100 px even with only one result, matching the log viewer. Smaller containers retain one column.

### Shared `/users` route

Spring and the SPA both use `/users` and `/users/<id>`. Axios sends `Accept: application/json`; browser navigation requests HTML. The Vite proxy bypasses only HTML GET navigations and forwards API requests to Spring. Production Nginx must apply the same distinction, as shown in the local deployment manifest. Forwarding every `/users` request to Spring would break direct navigation; serving every request as the SPA would return HTML to Axios.

## Authentication

Configure `API_PROXY_TARGET` with the Spring API origin using [.env.example](.env.example). Development and preview proxy `/auth/web`, `/api/logs`, `/users`, `/socket-sessions` and `/events` to that origin, including WebSocket upgrades for `/events`. This variable configures Vite and is not embedded in the browser build.

Serve the panel over HTTPS through your reverse proxy so the API's Secure, host-only cookies work. In production, serve `dist` with an SPA fallback for frontend routes and forward the same API paths to Spring on the panel's origin. Preserve Cookie, Set-Cookie and HTTPS forwarding headers; use HTTP/1.1 and forward Upgrade/Connection headers for `/events`. Permit idle WebSocket connections for the configured backend session lifetime. A static frontend server alone cannot answer API requests or notification connections.

Password fields in login, account creation and password changes are masked initially. Each field has an independent eye button to show or hide its value, with keyboard access and Spanish accessibility labels. Toggling visibility preserves the value, validation and autocomplete and does not submit the form.

The panel restores the session through CSRF initialization and refresh, keeps the user and CSRF token in memory, and sends cookies on API requests. Concurrent unauthorized operations submitted through `executeApiRequest` share one refresh and retry once. Login is required to open the administration routes. API authorization remains responsible for resource roles and scopes. The session identity exposes its `id`, `username`, `roles` and optional `scope`, while preserving additional fields returned by Spring.

`AppContextProvider` owns authentication and user state in React. `OperationProvider` injects implementations of the `ApiClient` and `AuthManager` interfaces and exposes `executeApiRequest` for authenticated operations, following the pattern used in file-explorer and mac-filter. `utils/api/impl/axios-api-client` implements the API endpoints as direct Axios calls wrapped by `executeRequest`. `utils/auth/impl/cookie-auth-manager` implements login, restoration and logout through the React authentication and user setters. Consumers depend on the interfaces, while concrete implementations stay in `impl` folders. The shared Axios instance sends cookies and adds CSRF headers through its request interceptor.

Run `node --experimental-strip-types --test tests/utils/auth/impl/cookie-auth-manager.test.ts tests/utils/api/impl/axios-api-client.test.ts tests/utils/socket/impl/socket-resource-subscription.test.ts tests/utils/user/user-form-utils.test.ts` for API and session tests.
