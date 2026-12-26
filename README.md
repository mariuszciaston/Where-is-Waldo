# Where's Waldo

## Project requirements

The Odin Project's [Where's Waldo (A Photo Tagging App)](docs/project_wheres_waldo_a_photo_tagging_app.md) assignment defines what to build.

## Testing references

- [Testing Routes and Controllers](docs/testing_routes_and_controllers.md)
- [Testing Database Operations](docs/testing_database_operations.md)

See the [lesson index](docs/README.md) for the online versions and license.

## Tech stack

- Node.js v24.22.0 LTS
- Express
- PostgreSQL
- Prisma ORM
- Typescript
- Eslint
- Prettier
- Tailwind CSS
- React (with React compiler)

## Local play

Use Node.js 24.22.0 (`nvm install 24.22.0`) and a running PostgreSQL server. From the repository root, install both workspaces and prepare two databases. The example uses your local PostgreSQL role and assumes a fresh checkout.

```sh
npm ci
createdb waldo
createdb waldo_test
cp server/.env.example server/.env
```

Edit `server/.env` so `DATABASE_URL` connects to `waldo` and `TEST_DATABASE_URL` connects to `waldo_test` with your local credentials. Keep secrets server-side and out of Git. Apply the committed migrations and seed the three scenes before starting the game.

```sh
npm run prisma:generate -w server
npm run prisma:deploy -w server
npm run prisma:seed -w server
npm run dev
```

Open [the gallery](http://localhost:5173). Vite forwards `/api` to Express on port 8080. Check that `curl http://localhost:5173/api/levels` and the gallery show Beach, Skiing and Space Station.

Pick Play, zoom with the wheel or pinch, and drag to pan. Tap or click a character and select their name. With the board focused, use the arrows to aim and Enter to select. Escape closes the menu. On phones, open Targets to see progress. Reload after a hit to verify the marker persists and the clock keeps running. Resume requires cookies in the same browser. Finish the checklist to stop the timer. If you qualify, save a name and check the scene leaderboard.

## Verification

Server tests migrate and clear game data in `TEST_DATABASE_URL`. Use a separate, disposable local database ending in `_test`. Browser tests need a local PostgreSQL role with `CREATEDB`. They create, migrate, seed and drop a fresh database for each run. Keep port 15173 free for the test client.

```sh
npx playwright install chromium
npm test --workspaces
npm run lint --workspaces
npm run format:check --workspaces
npm run build
npm run test:e2e
```

Playwright runs each scene in Chromium at 1440×900 and with touch at 320×720. Set `WALDO_SCREENSHOTS=/tmp/waldo-previews` before the browser command to capture both layouts.

## Deployment

Confirm publication rights for the supplied illustrations before any public release.

1. Provision PostgreSQL and supply `DATABASE_URL` through the server environment. Keep credentials and test settings out of client builds and `VITE_*` variables.
2. With Node.js 24.22.0, run `npm ci` and `npm run build`. Run `npm run prisma:deploy -w server` and `npm run prisma:seed -w server` against the deployment database using the build environment with development dependencies available.
3. Run `npm start -w server` to start the compiled Express listener in production mode on port 8081 by default. Keep the generated Prisma client and runtime dependencies available.
4. Serve `client/dist` over HTTPS. Forward `/api` and its subpaths unchanged to Express on the same origin, preserving cookies. Serve static files directly and fall back to `index.html` for client routes.
5. Check the catalog, refresh a round URL directly, and verify that progress and elapsed time survive. Production cookies require HTTPS.
