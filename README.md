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

## Local log reader

Set `LOG_DIRECTORY` in the Node environment or in a local `.env` using [.env.example](.env.example). The path points to the parent of `api-node-express`, `router-cpanel-service`, and `thumbnail-generator`. Keep these log folders outside `public/`, which Vite publishes as static content.

Each service folder contains files at `YYYY-MM/YYYY-MM-DD.log`, with one JSON record per line. `LogReaderUtil` reads a selected service and date through Node and returns up to ten records per page.

Open `/logs` with `pnpm dev` or run `pnpm build` followed by `pnpm preview` to use the built app. Select a service, month, and UTC date to browse its entries. The level filter applies before pagination. The viewer checks for changes every five seconds while displaying the current UTC date.

## Authentication

Configure `API_PROXY_TARGET` with the Spring API origin. Development and preview forward `/auth/web` to that origin and handle `/api/logs` through the local reader configured with `LOG_DIRECTORY`. Serve the panel over HTTPS through your local reverse proxy so the API's Secure, host-only cookies work. Forward Cookie and Set-Cookie headers. In deployed environments, route `/auth/web` to Spring on the panel's origin. The static build also requests the relative `/api/logs` URL; the deployed proxy determines which backend answers it. The Vite local reader is not included in `dist`.

The panel restores the session through CSRF initialization and refresh, keeps the user and CSRF token in memory, and sends cookies on API requests. Concurrent unauthorized operations submitted through `executeApiRequest` share one refresh and retry once. Login is required to open the administration routes. API authorization remains responsible for resource roles and scopes. The user payload is preserved as returned because the supplied contract does not define its fields.

`AppContextProvider` owns authentication and user state in React. `OperationProvider` injects implementations of the `ApiClient` and `AuthManager` interfaces and exposes `executeApiRequest` for authenticated operations, following the pattern used in file-explorer and mac-filter. `utils/api/impl/axios-api-client` implements the API endpoints as direct Axios calls wrapped by `executeRequest`. `utils/auth/impl/cookie-auth-manager` implements login, restoration and logout through the React authentication and user setters. Consumers depend on the interfaces, while concrete implementations stay in `impl` folders. The shared Axios instance sends cookies and adds CSRF headers through its request interceptor.

The existing log viewer uses `LogClient` with Fetch and does not participate in `executeApiRequest` session renewal yet. Adapting logs to authenticated Axios operations is deferred to the next issue.

Run `node --experimental-strip-types --test tests/utils/auth/impl/cookie-auth-manager.test.ts tests/utils/api/impl/axios-api-client.test.ts` for API and session tests.
