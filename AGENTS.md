# Repository Guidelines

See the [project requirements](README.md#project-requirements) for what to build and the [testing references](README.md#testing-references) for guidance on testing routes, controllers, and database operations.

## Project Structure

This repository uses npm workspaces for two TypeScript applications.

- `client/src/main.tsx` mounts the React app. Start with `App.tsx` for the UI and API request. Keep component styles and imported assets near the components that use them. Global styles live in `index.css`.
- `server/src/server.ts` configures Express, CORS, and the `GET /api` route. The Prisma client setup lives in `server/lib/prisma.ts`.
- `server/prisma/` contains the PostgreSQL schema, migrations, and seed script. Commit schema changes with their corresponding migrations.

## Setup and Development

Use Node.js 24.22.0 as pinned in `server/.nvmrc`. Run commands from the repository root.

- `npm ci` installs dependencies for both workspaces.
- `npm run dev` starts Vite on port 5173 and Express on port 8080 by default.
- `npm run build` generates the Prisma client, compiles the server, and builds the frontend.
- `npm start` runs the compiled server and previews the built frontend.

For database work, copy `server/.env.example` to `server/.env` and set `DATABASE_URL` to a local PostgreSQL database. Run `npm run prisma:migrate -w server` to apply development migrations. Keep credentials out of Git and client-visible `VITE_*` variables.

## Coding Style and Naming

Use PascalCase for React components and their filenames, such as `App.tsx`. Use camelCase for functions and variables. Follow each workspace’s Prettier configuration. The client uses two spaces, double quotes, and Tailwind class sorting. The server uses tabs with a width of two and single quotes.

## Testing and Verification

There is no automated test runner, test naming convention, or coverage threshold yet. Run `npm run lint --workspaces`, `npm run format:check --workspaces`, and `npm run build` before submitting changes.

For a smoke test, run `npm run dev`. Confirm that `curl http://localhost:8080/api` returns a `fruits` array and that `http://localhost:5173` displays the same items.

## Commits and Pull Requests

History is brief. Follow the existing `refactor: clean up package.json` pattern with a lowercase type and an imperative summary. Describe the change, link relevant issues, and list verification steps in the pull request. Include screenshots for visible UI changes.
