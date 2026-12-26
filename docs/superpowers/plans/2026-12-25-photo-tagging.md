# Photo Tagging Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver three searchable scenes with accurate tagging, resumable timed rounds, local bests and public per-scene rankings.

**Architecture:** Organize each workspace by feature. Express owns private answers, progress, time and ranking in PostgreSQL. React renders the public state and translates input through one image transform.

**Tech Stack:** Node 24.22.0, npm workspaces, TypeScript, React, React Router, Tailwind, Express, Prisma and PostgreSQL. Proposed tests use Vitest, Supertest, Testing Library and Playwright.

**Spec:** [Approved design](../specs/2026-12-25-photo-tagging-design.md) at a7f599f. Read both before execution.

## Global Constraints

- Use the existing three JPEGs and verified classic characters only. Never assume five, expose hidden coordinates to the browser or ship an empty scene.
- Time runs continuously from image readiness to the final distinct hit. No penalties, lives, accounts or pause.
- Use a light Gallery layout, right checklist and mobile Targets toggle. Support 320 CSS pixels, keyboard, mouse and touch.
- Use relative /api requests through the existing Vite proxies. Keep production same-origin over HTTPS. Never accept client times.
- Preserve migration history and sample data. Run tests only against a dedicated test database. Keep credentials and .superpowers/ previews out of commits.
- No public deployment, push or assignment submission here. Confirm illustration publication rights before release.

## Review Focus

- Two tabs opening a level together should resume one round even under React StrictMode.
- A lost final-hit response should restore one result without advancing the clock again.
- A changed viewport mid-round should keep a marker on the same image detail.
- A second finger landing during a tap should never submit a guess.
- A blocked browser storage write should leave the completed result and score entry usable.

---

## File map and shared contract

Paths below are relative to the repository root. Each task lists its exact files, including its test. Server features live under server/src/features and client features under client/src/features. Use NodeNext .js relative imports on the server. Keep server/lib/prisma.ts as the singleton. Client types in client/src/lib/api.ts mirror the public JSON types in server/src/contracts.ts. Extend both only when the corresponding feature lands.

- Point = { x: number, y: number }. Target = { id: string, name: string }. Level = { id: string, name: string, image: string, width: number, height: number, targets: Target[], activeRoundId: string | null }.
- Round = { id: string, levelId: string, status: 'active' | 'finished' | 'abandoned', elapsedMs: number, finds: Array<{ targetId: string, anchor: Point }>, eligible: boolean, published: boolean }. Guess = Point & { targetId: string }. Reply = { hit: boolean, round: Round }. Score = { name: string, elapsedMs: number }.
- Return JSON objects directly, arrays for collections, errors as { error: string }. Use 200 for successful reads and mutations. Private responses use Cache-Control: no-store. Never serialize database rows directly.
- Run commands from root. Use Vitest it/expect for unit and integration assertions and Playwright test/expect for browser assertions. Before edits record node --version, npm run build, npm run lint --workspaces and npm run format:check --workspaces. Compare failures with this baseline. Use npm install from root with -w for workspace packages and commit the root lockfile. In each test block, assertions describe the named fixture. Supply fixture setup in that test file.

### Task 1: Verified scene data and isolated database tests

**Files**
- Modify `server/package.json`
- Modify `package-lock.json`
- Modify `server/.env.example`
- Modify `server/prisma/schema.prisma`
- Create `server/prisma/migrations/20261225000100_game/migration.sql`
- Create `server/prisma/scenes.ts`
- Modify `server/prisma/seed.ts`
- Create `server/test/run.ts`
- Create `server/test/database.ts`
- Test `server/test/scenes.test.ts`

**Interfaces**
- Consumes Existing JPEGs, Prisma singleton and DATABASE_URL.
- scenes.ts exports scenes: SceneSeed[], validateScene(scene: SceneSeed): void and seedScenes(db: PrismaClient): Promise<void>. database.ts exports resetTestDb(): Promise<void> and assertTestUrl(url: string): void.

- [ ] Install vitest, supertest and @types/supertest as server dev dependencies. Use vitest run --no-file-parallelism through the guarded launcher below.
- [ ] Write the failing test in `server/test/scenes.test.ts` with these assertions.

```ts
it('refuses ordinary databases', () => expect(() => assertTestUrl('postgresql://localhost/waldo')).toThrow())
it('rejects empty rosters', () => expect(() => validateScene({...scenes[0], targets: []})).toThrow())
// after two seeds in a test using the isolated Prisma client db
expect(await db.level.count()).toBe(3)
expect(await db.target.count()).toBe(scenes.reduce((n,s) => n+s.targets.length,0))
```

- [ ] Run `npm test -w server -- test/scenes.test.ts`. Expect missing launcher or scenes module.
- [ ] Require TEST_DATABASE_URL with a local PostgreSQL database name ending in _test, distinct from development. Validate before connecting or migrating. Export a validated test DATABASE_URL before starting Vitest, using a server/test/run.ts launcher via tsx in the test script. Forward test file arguments and reject an absent or unsafe URL before starting Vitest or Prisma. Apply prisma migrate deploy to that URL and delete only game rows in dependency order before each test. Test the guard with missing and development URLs.
- [ ] Create additive Level, Target, Round, Find and Score tables and matching Prisma models. Use text IDs, stable scene-qualified target IDs, normalized bounds and anchors, owner ID, start/finish timestamps, status, unique (roundId,targetId) and unique score roundId. Store score name and derive elapsed time from the round. Add a partial unique index on (ownerId,levelId) for active rounds. Generate the client with npm run prisma:generate -w server.
- [ ] Inspect Beach 2560×1644, Skiing 2560×1623 and Space Station 2560×1685 at native size. Record only visually confirmed Waldo, Wenda, Wizard Whitebeard, Odlaw and Woof bounds with small fixed margins and visible anchors. Divide pixel coordinates by intrinsic dimensions. Validate unique IDs, ordered finite bounds in [0,1] and enclosed anchors. Flag an unverified empty scene for review.
- [ ] Keep raw scene data importable without creating a database connection. Replace the demo seed with transactional upserts by stable IDs. Point db:seed at the existing prisma:seed script. Preserve existing User and Post rows.
- [ ] Run `npm test -w server -- test/scenes.test.ts` again. Expect all cases to pass.
- [ ] Commit this task only.

```bash
git add -- server/package.json package-lock.json server/.env.example server/prisma/schema.prisma server/prisma/migrations/20261225000100_game/migration.sql server/prisma/scenes.ts server/prisma/seed.ts server/test/run.ts server/test/database.ts server/test/scenes.test.ts
git commit -m "feat: add verified scene seeds and game tables" -- server/package.json package-lock.json server/.env.example server/prisma/schema.prisma server/prisma/migrations/20261225000100_game/migration.sql server/prisma/scenes.ts server/prisma/seed.ts server/test/run.ts server/test/database.ts server/test/scenes.test.ts
```

### Task 2: Public catalog and anonymous ownership

**Files**
- Create `server/src/app.ts`
- Modify `server/src/server.ts`
- Create `server/src/contracts.ts`
- Create `server/src/middleware/owner.ts`
- Create `server/src/features/levels/routes.ts`
- Test `server/test/levels.test.ts`

**Interfaces**
- Consumes seedScenes(db), resetTestDb() and Level.
- app.ts exports createApp(now?: () => Date): Express. owner.ts exports owner: RequestHandler setting res.locals.ownerId. routes.ts exports levels: Router.

- [ ] Write the failing test in `server/test/levels.test.ts` with these assertions.

```ts
// catalog hides answers and establishes ownership
const r = await request(createApp()).get('/api/levels').expect(200)
expect(r.body).toHaveLength(3)
expect(Object.keys(r.body[0].targets[0]).sort()).toEqual(['id','name'])
expect(r.headers['set-cookie'][0]).toMatch(/HttpOnly/i)
expect(r.headers['set-cookie'][0]).toMatch(/SameSite=Lax/i)
```

- [ ] Run `npm test -w server -- test/levels.test.ts`. Expect missing createApp.
- [ ] Move app configuration out of the listener. Configure JSON parsing and error mapping. Issue a persistent random opaque HttpOnly SameSite=Lax cookie on catalog load, Secure in production. Require that cookie for round operations. Use same-origin requests and remove permissive cross-origin handling.
- [ ] Replace GET /api fruit data with GET /api/levels. Select explicit public fields and only the owner’s active ID. Preserve the existing development and production ports.
- [ ] Run `npm test -w server -- test/levels.test.ts` again. Expect all cases to pass.
- [ ] Commit this task only.

```bash
git add -- server/src/app.ts server/src/server.ts server/src/contracts.ts server/src/middleware/owner.ts server/src/features/levels/routes.ts server/test/levels.test.ts
git commit -m "feat: serve public scenes with anonymous ownership" -- server/src/app.ts server/src/server.ts server/src/contracts.ts server/src/middleware/owner.ts server/src/features/levels/routes.ts server/test/levels.test.ts
```

### Task 3: Start, restore and restart rounds

**Files**
- Modify `server/src/app.ts`
- Modify `server/src/contracts.ts`
- Create `server/src/features/games/routes.ts`
- Create `server/src/features/games/rounds.ts`
- Test `server/test/rounds.test.ts`

**Interfaces**
- Consumes createApp(now), owner, Level and an initialized Supertest agent cookie.
- rounds.ts exports start(ownerId: string, levelId: string): Promise<Round>, restore(ownerId: string, id: string): Promise<Round> and restart(ownerId: string, id: string): Promise<Round> from rounds(now: () => Date).

- [ ] Write the failing test in `server/test/rounds.test.ts` with these assertions.

```ts
// concurrent starts, advance injected clock 61000 ms, then restore
expect(second.id).toBe(first.id)
expect(restored.elapsedMs).toBe(61000)
expect(foreign.status).toBe(404)
expect(replacement.id).not.toBe(first.id)
expect(staleRestart.status).toBe(409)
```

- [ ] Run `npm test -w server -- test/rounds.test.ts`. Expect start route returns 404.
- [ ] Mount POST /api/levels/:id/rounds and GET /api/rounds/:id. Reuse an active row on a concurrent creation conflict. Return only owned finds and elapsed milliseconds from server dates. Missing cookies receive 401. Unknown or foreign IDs receive 404.
- [ ] Mount POST /api/rounds/:id/restart. Lock the owned active row, abandon it and create the replacement atomically. Reject stale mutations with 409. Test Promise.all starts using the same initialized cookie and verify only one active row.
- [ ] Run `npm test -w server -- test/rounds.test.ts` again. Expect all cases to pass.
- [ ] Commit this task only.

```bash
git add -- server/src/app.ts server/src/contracts.ts server/src/features/games/routes.ts server/src/features/games/rounds.ts server/test/rounds.test.ts
git commit -m "feat: persist resumable browser rounds" -- server/src/app.ts server/src/contracts.ts server/src/features/games/routes.ts server/src/features/games/rounds.ts server/test/rounds.test.ts
```

### Task 4: Authoritative guesses and completion

**Files**
- Modify `server/src/contracts.ts`
- Modify `server/src/features/games/routes.ts`
- Create `server/src/features/games/guesses.ts`
- Modify `server/src/features/games/rounds.ts`
- Test `server/test/guesses.test.ts`

**Interfaces**
- Consumes Guess, Reply and the owned round projection from rounds.ts.
- guesses.ts exports guess(ownerId: string, id: string, input: Guess, now: () => Date): Promise<Reply>.

- [ ] Write the failing test in `server/test/guesses.test.ts` with these assertions.

```ts
// two-target fixture, inclusive corner hit, duplicate, miss and concurrent final attempts
expect(corner.hit).toBe(true)
expect(duplicate.round.finds).toHaveLength(1)
expect(miss.hit).toBe(false)
expect(finalStatuses.sort()).toEqual([200,409])
expect(restored).toMatchObject({status:'finished',elapsedMs:7500})
expect(restored.finds).toHaveLength(2)
```

- [ ] Run `npm test -w server -- test/guesses.test.ts`. Expect guess route returns 404.
- [ ] Mount POST /api/rounds/:id/guesses. Reject malformed, non-finite, out-of-range points, extra timing fields and foreign targets with 400. Test x=-0.01, y=1.01, null, wrong scene and both inclusive bounds.
- [ ] Lock the owned round inside a transaction. Compare the point with the selected bounds. Insert a unique find only on a hit. Return existing marks for active duplicates. On reaching the actual roster count, set finish once. Reject closed rounds with 409. Repeat with a one-target fixture and verify a later read does not increase time.
- [ ] Run `npm test -w server -- test/guesses.test.ts` again. Expect all cases to pass.
- [ ] Commit this task only.

```bash
git add -- server/src/contracts.ts server/src/features/games/routes.ts server/src/features/games/guesses.ts server/src/features/games/rounds.ts server/test/guesses.test.ts
git commit -m "feat: validate guesses and finish rounds atomically" -- server/src/contracts.ts server/src/features/games/routes.ts server/src/features/games/guesses.ts server/src/features/games/rounds.ts server/test/guesses.test.ts
```

### Task 5: Per-level top ten

**Files**
- Modify `server/src/app.ts`
- Modify `server/src/contracts.ts`
- Modify `server/src/features/games/rounds.ts`
- Create `server/src/features/scores/routes.ts`
- Create `server/src/features/scores/ranking.ts`
- Test `server/test/scores.test.ts`

**Interfaces**
- Consumes Owned finished Round, Level and Score.
- ranking.ts exports top(levelId: string): Promise<Score[]>, qualifies(id: string): Promise<boolean> and publish(ownerId: string, id: string, name: string): Promise<Score>.

- [ ] Write the failing test in `server/test/scores.test.ts` with these assertions.

```ts
// eleven qualifying attempts, tie broken by finish then ID
expect(board).toHaveLength(10)
expect(board[0]).toEqual({name:'Ada',elapsedMs:1010})
expect(retry.body).toEqual(saved.body)
expect(displaced.status).toBe(409)
expect(otherLevel.body).toEqual([])
```

- [ ] Run `npm test -w server -- test/scores.test.ts`. Expect scores route returns 404.
- [ ] Mount GET /api/levels/:id/scores. Rank published rounds by elapsed milliseconds, earlier finish and ascending ID. Compute eligible for unpublished finishes against the same ordering and published from score existence.
- [ ] Mount POST /api/rounds/:id/score. Accept only name, reject controls and trimmed lengths outside 1–24 Unicode code points with 400. Lock the level to serialize publication. Check ownership, completion and qualification again. Return the original score on retries. Test 1, 24 and 25 characters, whitespace, repeated names, 404 foreign rounds and 409 unfinished attempts.
- [ ] Run `npm test -w server -- test/scores.test.ts` again. Expect all cases to pass.
- [ ] Commit this task only.

```bash
git add -- server/src/app.ts server/src/contracts.ts server/src/features/games/rounds.ts server/src/features/scores/routes.ts server/src/features/scores/ranking.ts server/test/scores.test.ts
git commit -m "feat: rank and publish verified times" -- server/src/app.ts server/src/contracts.ts server/src/features/games/rounds.ts server/src/features/scores/routes.ts server/src/features/scores/ranking.ts server/test/scores.test.ts
```

### Task 6: Gallery and browser API

**Files**
- Modify `client/package.json`
- Modify `package-lock.json`
- Modify `client/src/App.tsx`
- Modify `client/src/App.css`
- Modify `client/src/index.css`
- Create `client/src/lib/api.ts`
- Create `client/src/features/levels/Gallery.tsx`
- Create `client/src/features/leaderboard/bests.ts`
- Test `client/src/features/levels/Gallery.test.tsx`

**Interfaces**
- Consumes GET /api/levels and public types above.
- api.ts exports api<T>(path: string, init?: RequestInit): Promise<T> and ApiError with status: number. bests.ts exports best(id: string): number | null and recordBest(id: string, ms: number): boolean. Gallery(): React.JSX.Element.

- [ ] Install vitest, jsdom, @testing-library/react and @testing-library/user-event as client dev dependencies. Set test to vitest run --environment jsdom.
- [ ] Write the failing test in `client/src/features/levels/Gallery.test.tsx` with these assertions.

```ts
// three mocked levels, first active, second previously completed
expect(await screen.findByRole('link',{name:/Resume Beach/})).toBeTruthy()
expect(screen.getByText(/02:14.000/)).toBeTruthy()
expect(screen.getByText(/No time yet/)).toBeTruthy()
expect(recordBest('skiing',150000)).toBe(false)
expect(best('skiing')).toBe(134000)
```

- [ ] Run `npm test -w client -- src/features/levels/Gallery.test.tsx`. Expect missing Gallery.
- [ ] Replace the hard-coded fruit request with typed JSON fetch under /api and shared catalog loading. Use React Router for /, /play/:levelId, /rounds/:id and /scores/:levelId. Wire destination components as they land. Serialize first catalog initialization across same-origin tabs with a browser lock when available and deduplicate in-flight calls in StrictMode.
- [ ] Render the light gallery with three responsive landscape cards, Play or Resume, best time and leaderboard links. Provide retry on load failure. Store only improved finite nonnegative millisecond times in localStorage by level. Ignore malformed values and catch storage errors. Use MM:SS.mmm throughout with unbounded minutes.
- [ ] Run `npm test -w client -- src/features/levels/Gallery.test.tsx` again. Expect all cases to pass.
- [ ] Commit this task only.

```bash
git add -- client/package.json package-lock.json client/src/App.tsx client/src/App.css client/src/index.css client/src/lib/api.ts client/src/features/levels/Gallery.tsx client/src/features/leaderboard/bests.ts client/src/features/levels/Gallery.test.tsx
git commit -m "feat: replace demo with level gallery" -- client/package.json package-lock.json client/src/App.tsx client/src/App.css client/src/index.css client/src/lib/api.ts client/src/features/levels/Gallery.tsx client/src/features/leaderboard/bests.ts client/src/features/levels/Gallery.test.tsx
```

### Task 7: Zoom, pan and marking surface

**Files**
- Create `client/src/features/game/geometry.ts`
- Create `client/src/features/game/Board.tsx`
- Modify `client/src/App.css`
- Test `client/src/features/game/Board.test.tsx`

**Interfaces**
- Consumes Point, Level and Round.finds from api.ts.
- geometry.ts exports project(p: Point, rect: DOMRectReadOnly): Point | null for client pixels to fractions. Board({level,finds,onTarget}: {level: Level, finds: Round["finds"], onTarget: (p: Point|null) => void}): React.JSX.Element.

- [ ] Write the failing test in `client/src/features/game/Board.test.tsx` with these assertions.

```ts
// transformed image with letterboxing
const rect = new DOMRect(10,30,400,200)
expect(project({x:110,y:130},rect)).toEqual({x:.25,y:.5})
expect(project({x:5,y:130},rect)).toBeNull()
// after resize and after a two-pointer pinch ending in pointerup
expect(marker.style.left).toBe('25%')
expect(onTarget).not.toHaveBeenCalledWith(expect.objectContaining({x:expect.any(Number)}))
```

- [ ] Run `npm test -w client -- src/features/game/Board.test.tsx`. Expect missing geometry.
- [ ] Use the actual transformed image element rectangle. Subtract left/top and divide by width/height. Reject empty dimensions and points outside. Position all markers and the targeting box as percentages inside that same transformed layer. Fit initially and recalculate on resize.
- [ ] Implement pointer capture, drag threshold 5 CSS pixels and suppression until every pointer lifts after pinch or cancel. Preserve the focal point on wheel and pinch. Clamp pan, allow at least native resolution and add labeled plus, minus and Reset view. Arrow keys move a focused reticle, Enter selects and Escape clears. Test wheel focus, reset, drag and pinch.
- [ ] Run `npm test -w client -- src/features/game/Board.test.tsx` again. Expect all cases to pass.
- [ ] Commit this task only.

```bash
git add -- client/src/features/game/geometry.ts client/src/features/game/Board.tsx client/src/App.css client/src/features/game/Board.test.tsx
git commit -m "feat: support responsive image navigation" -- client/src/features/game/geometry.ts client/src/features/game/Board.tsx client/src/App.css client/src/features/game/Board.test.tsx
```

### Task 8: Playable round and recovery

**Files**
- Modify `client/src/App.tsx`
- Create `client/src/features/game/Game.tsx`
- Create `client/src/features/game/useRound.ts`
- Create `client/src/features/game/TargetMenu.tsx`
- Modify `client/src/App.css`
- Test `client/src/features/game/Game.test.tsx`

**Interfaces**
- Consumes Board, api<T>, Level, Round, Guess and Reply.
- Provides Game(): React.JSX.Element, useRound(level: Level, id?: string) returns {round: Round|null, pending: boolean, error: string|null, submit(g: Guess): Promise<void>, restart(): Promise<void>, retry(): Promise<void>}. TargetMenu receives remaining Target[], point: Point, onPick(id: string) and onClose().

- [ ] Write the failing test in `client/src/features/game/Game.test.tsx` with these assertions.

```ts
// hold image decode, then simulate a lost final response and a successful GET
expect(startCalls).toHaveLength(0)
await resolveDecode()
expect(await screen.findByText('Found 1 of 2')).toBeTruthy()
await chooseLastTarget()
expect(await screen.findByText('00:07.500')).toBeTruthy()
expect(guessCalls).toHaveLength(1)
```

- [ ] Run `npm test -w client -- src/features/game/Game.test.tsx`. Expect missing Game.
- [ ] Decode before POST start, reveal after success and replace history with /rounds/:id. Restore that URL via GET even for completed rounds. On failed decode offer retry. Explain cookie failures. Display server elapsed plus performance.now() delta while active. Refresh on focus. Ignore stale responses after navigation. Confirm restart and replace URL. Use a fresh start for replay.
- [ ] Use a right checklist with checked names and a Targets toggle below 768px. Open a clamped adjacent menu on desktop and a bottom tray on narrow screens. Keep the point visible. Exclude found targets. Dismiss on Escape, outside or selection and return focus. Announce hits and “Try again” via a live region. Test dismissal, retargeting and keyboard selection.
- [ ] Disable repeat selection during submission. Reconcile lost responses and 409 via GET before retrying. Show retry when offline, preserve markers and freeze the official time on completion. Use local test helpers resolveDecode(): Promise<void> to release the deferred image load and chooseLastTarget(): Promise<void> to click the board and remaining name. Test refresh with elapsed time away, abandoned rounds, failed decode and lost completion using mocked fetch and a deferred decode promise.
- [ ] Run `npm test -w client -- src/features/game/Game.test.tsx` again. Expect all cases to pass.
- [ ] Commit this task only.

```bash
git add -- client/src/App.tsx client/src/features/game/Game.tsx client/src/features/game/useRound.ts client/src/features/game/TargetMenu.tsx client/src/App.css client/src/features/game/Game.test.tsx
git commit -m "feat: connect gameplay and recover interrupted rounds" -- client/src/App.tsx client/src/features/game/Game.tsx client/src/features/game/useRound.ts client/src/features/game/TargetMenu.tsx client/src/App.css client/src/features/game/Game.test.tsx
```

### Task 9: Results and rankings UI

**Files**
- Modify `client/src/App.tsx`
- Modify `client/src/features/game/Game.tsx`
- Create `client/src/features/leaderboard/Results.tsx`
- Create `client/src/features/leaderboard/Leaderboard.tsx`
- Modify `client/src/features/leaderboard/bests.ts`
- Test `client/src/features/leaderboard/Results.test.tsx`

**Interfaces**
- Consumes Finished Round, Score[], api<T>, best and recordBest.
- Provides Results({round}: {round: Round}): React.JSX.Element and Leaderboard(): React.JSX.Element.

- [ ] Write the failing test in `client/src/features/leaderboard/Results.test.tsx` with these assertions.

```ts
// storage.setItem throws, eligible finish
expect(screen.getByText('00:07.500')).toBeTruthy()
expect(screen.getByRole('textbox')).toBeTruthy()
expect(JSON.parse(postBody)).toEqual({name:'Ada'})
expect(await screen.findByText(/Score saved/)).toBeTruthy()
```

- [ ] Run `npm test -w client -- src/features/leaderboard/Results.test.tsx`. Expect missing Results.
- [ ] Record the minimum on completion regardless of publication. Show personal best status or storage unavailable, qualifying optional name form, skip, replay, gallery and leaderboard. Keep retry usable after network errors. On displacement explain the lost spot. Test skipped, already published and nonqualifying results.
- [ ] Render per-scene rankings, empty and retry views. Show names as text and times with the same precision as results. Verify scene switching and a name containing markup.
- [ ] Run `npm test -w client -- src/features/leaderboard/Results.test.tsx` again. Expect all cases to pass.
- [ ] Commit this task only.

```bash
git add -- client/src/App.tsx client/src/features/game/Game.tsx client/src/features/leaderboard/Results.tsx client/src/features/leaderboard/Leaderboard.tsx client/src/features/leaderboard/bests.ts client/src/features/leaderboard/Results.test.tsx
git commit -m "test: display results and scene leaderboards" -- client/src/App.tsx client/src/features/game/Game.tsx client/src/features/leaderboard/Results.tsx client/src/features/leaderboard/Leaderboard.tsx client/src/features/leaderboard/bests.ts client/src/features/leaderboard/Results.test.tsx
```

### Task 10: End-to-end acceptance and release instructions

**Files**
- Modify `package.json`
- Modify `package-lock.json`
- Create `playwright.config.ts`
- Modify `README.md`
- Modify `AGENTS.md`
- Test `e2e/game.spec.ts`

**Interfaces**
- Consumes Production gallery and round flow, private scene fixtures in the Node test process only.
- Provides npm run test:e2e and documented local and deployment checks.

- [ ] Install @playwright/test as a root dev dependency and Chromium with npx playwright install chromium. Set test:e2e to playwright test.
- [ ] Write the failing test in `e2e/game.spec.ts` with these assertions.

```ts
// for every scene in desktop and touch projects
await expect(page.getByText('Found 0 of '+scene.targets.length)).toBeVisible()
await expect(page.getByRole('button',{name:'Reset view'})).toBeVisible()
expect(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth)).toBe(true)
// after last hit and publication
await expect(page.getByText('Score saved')).toBeVisible()
```

- [ ] Run `npm run test:e2e`. Expect failure because the local test servers are not configured yet.
- [ ] Configure isolated local servers and a separate guarded PostgreSQL _test database. Migrate and seed before launching. Reuse the test URL guard before connecting. Use one worker and fresh browser contexts. Use a fresh dedicated browser database per run and clear game rows between projects before reseeding. Run at 1440×900 and 320×720 with touch. Keep coordinates out of client code.
- [ ] Exercise every verified anchor using rendered image bounds at fit and zoom, pan and reset, reload after a hit, check stored markers, finish and publish. Test two tabs starting the same scene and assert matching round URLs. Verify no hidden answers in catalog or start responses.
- [ ] Update README and AGENTS smoke instructions for Node 24.22.0, npm ci, environment, migrations, seed, test database, local play and deployment. Specify static client/dist with SPA fallback, /api forwarded to the compiled Express listener, HTTPS, PostgreSQL and server-side environment. Note the publication rights check. Capture desktop and phone screenshots outside tracked source.
- [ ] Run npm test --workspaces, npm run lint --workspaces, npm run format:check --workspaces and npm run build. Require passing tests and build. Resolve new lint and formatting failures and report any unchanged baseline issues.
- [ ] Run `npm run test:e2e` again. Expect all cases to pass.
- [ ] Commit this task only.

```bash
git add -- package.json package-lock.json playwright.config.ts README.md AGENTS.md e2e/game.spec.ts
git commit -m "feat: verify complete rounds and document deployment" -- package.json package-lock.json playwright.config.ts README.md AGENTS.md e2e/game.spec.ts
```
