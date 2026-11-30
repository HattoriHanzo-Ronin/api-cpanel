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
