# Repository Guidelines

See the [project requirements](README.md#project-requirements) for what to build and the [testing references](README.md#testing-references) for guidance on testing routes, controllers, and database operations.

## Project Structure

This repository uses npm workspaces for two TypeScript applications.

- `client/src/main.tsx` mounts the React app. Routes live in `App.tsx`, feature code in `client/src/features`, and HTTP helpers in `client/src/lib/api.ts`. Keep component styles and imported assets near the components that use them. Global styles live in `index.css`.
- `server/src/server.ts` starts the Express app defined in `server/src/app.ts`. API routes live under `server/src/features`. The Prisma client setup lives in `server/lib/prisma.ts`.
- `server/prisma/` contains the PostgreSQL schema, migrations, and seed script. Commit schema changes with their corresponding migrations.

## Setup and Development

Use Node.js 24.22.0 as pinned in `server/.nvmrc`. Run commands from the repository root.

- `npm ci` installs dependencies for both workspaces.
- `npm run dev` starts Vite on port 5173 and Express on port 8080 by default.
- `npm run build` generates the Prisma client, compiles the server, and builds the frontend.
- `npm start` runs the compiled server and previews the built frontend.

After `npm ci`, copy `server/.env.example` to `server/.env` on first setup. Configure separate local PostgreSQL databases for `DATABASE_URL` and `TEST_DATABASE_URL`. The latter must end in `_test` and can be cleared by tests. Run `npm run prisma:generate -w server`, `npm run prisma:deploy -w server`, then `npm run prisma:seed -w server`. Use `npm run prisma:migrate -w server` to create development migrations. Keep credentials out of Git and client-visible `VITE_*` variables.

## Coding Style and Naming

Use PascalCase for React components and their filenames, such as `App.tsx`. Use camelCase for functions and variables. Follow each workspace’s Prettier configuration. The client uses two spaces, double quotes, and Tailwind class sorting. The server uses tabs with a width of two and single quotes.

## Testing and Verification

Run `npm test --workspaces`, `npm run lint --workspaces`, `npm run format:check --workspaces`, and `npm run build` before submitting changes. Install Chromium with `npx playwright install chromium` and run `npm run test:e2e` with a local test role that can create databases. Keep private answer fixtures in Node code.

For a smoke test, run `npm run dev`. Confirm that `curl http://localhost:5173/api/levels` matches all three scenes at `http://localhost:5173`. Tag a character, reload to check progress and time, finish and verify score publication.

Follow the [deployment checks](README.md#deployment) for PostgreSQL, server environment, migrations and seed. Serve `client/dist` over HTTPS with SPA fallback and proxy `/api` to compiled Express. Verify illustration publication rights before release.

## Commits and Pull Requests

History is brief. Follow the existing `refactor: clean up package.json` pattern with a lowercase type and an imperative summary. Describe the change, link relevant issues, and list verification steps in the pull request. Include screenshots for visible UI changes.
