# Where's Waldo photo tagging game

## Intent and scope

Build a portfolio-quality, anonymous photo tagging game for desktop and mobile using the [Odin assignment](../../project_wheres_waldo_a_photo_tagging_app.md) and its multi-image extra credit. Players should be able to search a detailed illustration comfortably, trust the timer, recover from refreshes and compare results. Success means completing a round on each supplied image with real server validation and automated coverage.

The agreed choices are the Gallery visual style, side checklist, hybrid selection menu, a scene-specific roster of verified classic characters, pure elapsed time, continuous resume, per-level top ten, device personal bests and feature-based architecture. The specific rules and technical details below are proposals where the discussion left them open.

Exclude accounts, global rankings across scenes, penalties, lives, pauses, hints, an editor and advanced anti-cheat. Avoid exposing the answer key, losing progress on reload or letting zoom change what counts as a hit.

## Approaches

- Simple routes and component state minimize setup but mix timing, persistence and input handling.
- Application-wide layers separate controllers, services and hooks, but each game change spans several directories.
- **Selected — feature-based modules.** Keep related behavior and tests together, with thin routes and services inside each server feature. A little more structure is worthwhile because playing, browsing and publishing results have different rules.

Keep the existing npm workspaces, Node 24, TypeScript, React, React Router, Tailwind, Express, Prisma and PostgreSQL. Replace the fruit demo. In client/src/features use levels, game and leaderboard. In server/src/features use levels, games and scores. Share only common UI, HTTP helpers, database access and middleware. Export the Express app separately from the listener for route tests.

## Player experience

1. **Gallery** — Light neutral background, dark sans-serif titles, blue actions and three uncluttered landscape previews. Each shows Beach, Skiing or Space Station, personal best or “No time yet”, and Play or Resume. Offer a separate leaderboard view by scene. Stack cards on narrow screens.
2. **Play** — Show a back action, scene name, personal best and running time. Fit the full illustration initially. A right panel lists found count and names with check marks. On phones a Targets button toggles the checklist. Keep the image usable at 320 CSS pixels wide. Use wheel or pinch to zoom around the pointer or gesture center, drag to pan, and offer plus, minus and reset controls. Allow zoom to at least native resolution. Clamp panning to image bounds. Reset view never restarts the round.
3. **Guess** — A click or tap inside the image shows a targeting box. Dragging or pinching never triggers selection. List only remaining characters in a nearby menu on desktop, repositioned to stay visible, or a bottom tray on narrow touch screens. Keep the target visible. Clicking elsewhere dismisses or retargets. Escape dismisses. Provide labeled controls, visible keyboard focus, a movable keyboard target and Enter to open the menu.
4. **Feedback** — Submit one guess at a time. Close the menu after resolution. A miss shows “Try again” with no penalty. A hit adds a persistent marker and checks the name. Announce both to screen readers. On a network failure reconcile with server state and offer retry. Never treat a failed request as a miss.
5. **Finish** — Freeze the official time on the last hit. Show time, personal best status, optional name entry for qualifying scores, replay, gallery and leaderboard actions. Name entry time never affects results.

## Images and coordinates

Use the repository's three JPEGs in client/public/images. Seed their paths, intrinsic dimensions and target records. Verify Waldo, Wenda, Wizard Whitebeard, Odlaw and Woof individually at full resolution before release. The mockups assume five and do not establish their locations. Record visible bounds and a marker anchor for each verified target. Include only verified members of the classic cast in each scene. A missing character does not block the scene. Never invent positions or substitute unrelated targets. Derive the checklist, menu, progress total and server completion condition from the same scene roster. A round ends when every member of that roster has been found. Reject empty rosters during seed validation.

Store bounds as fractions of intrinsic width and height. Convert pointer coordinates using the actual transformed image rectangle, excluding letterboxing. Render overlays in the same coordinate system. The server checks whether the submitted point lies inside the selected character's bounds, inclusive of edges. Include a small fixed margin in authored bounds for tiny visible details. The targeting box indicates the point, not a client-controlled hit radius. Return marker anchors only for confirmed finds.

## Round lifecycle and storage

Use an opaque random browser identifier in an HTTP-only, same-site cookie, secure in production. Serve the app and API on one origin in production and use a local Vite proxy in development. Scope private queries to that browser. No cross-device recovery. Keep personal bests as minimum completed milliseconds per level in local storage, even if the player skips publication. If local storage is unavailable, gameplay still works. Explain when cookies are needed for resume.

After the image decodes, start or resume the round and reveal the playable image when the server responds. Failed image loads offer retry before starting a new timer. Store one active round per browser per scene. Leaving, switching scenes or refreshing preserves progress and elapsed time. Restore markers and the original start time. Use server elapsed time plus a monotonic client clock for display and resync on focus. Explicit restart requires confirmation, abandons the active round and starts fresh. Restore a completed result on refresh until the player leaves or replays.

Add a Prisma migration without rewriting migration history or deleting existing sample data. Replace the sample seed with repeatable level and target upserts. Model levels, targets, anonymous rounds, finds unique by round and target, and optional published scores unique by round. Persist server start and finish timestamps, status and browser ownership. Serialize concurrent updates per round. Duplicate finds cannot advance progress. Finish exactly once in the transaction recording the final distinct hit. Enforce active-round uniqueness in PostgreSQL.

## API and ranking

Proposed endpoints under /api return JSON.

- GET /levels returns public scene metadata, target names and IDs, plus the current browser's resume availability. Never include hidden bounds.
- POST /levels/:id/rounds starts or resumes. GET /rounds/:id restores status, found markers, elapsed time and completion details. POST /rounds/:id/restart replaces the current round.
- POST /rounds/:id/guesses accepts target ID and finite x and y in [0,1]. Validate scene membership and ownership. Return hit or miss and authoritative progress. Reject invalid input with 400, inaccessible rounds with 404 and stale transitions with 409. Refresh state after conflicts.
- GET /levels/:id/scores returns up to ten public names and times. POST /rounds/:id/score accepts only a trimmed display name of 1–24 characters without control characters. Render names as text. Derive time and scene from the completed owned round. One submission per round, with safe retries.

Rank by ascending elapsed milliseconds, then earlier finish, then round ID. Display consistent precision. Recheck qualification when saving and explain if another player took the spot. Allow repeated names and multiple qualifying runs. Never accept client timestamps or guessed scores.

## Verification and delivery

Follow the local [route](../../testing_routes_and_controllers.md) and [database](../../testing_database_operations.md) lessons. Use Supertest against the exported app and isolated PostgreSQL integration tests with migrations and reset between cases. Refuse to reset a non-test database. Cover ownership, bounds, wrong guesses, duplicate and concurrent hits, timing, refresh, restart, score eligibility, ties and retries. Test client coordinate conversion, gesture suppression, menu dismissal, personal bests and error recovery. Exercise a complete desktop and mobile round, including zoom, reload and publication. Test different roster sizes, including fewer than five, and reject guesses for characters absent from the scene. Check each authored target at multiple sizes.

Run workspace lint and format checks, automated tests and root build. Record pre-existing failures separately. Update setup and smoke-test instructions to replace the fruit example. Prepare deployment instructions for a same-origin build with PostgreSQL migrations, seed and environment settings. Verify permission to publish the supplied illustrations before public release. Public hosting, GitHub push and Odin submission are separate release actions.

The builder chooses exact breakpoints, visual spacing, gesture library if needed, test runner, schema names and deployment provider. Preserve the behavior above and document setup decisions.
