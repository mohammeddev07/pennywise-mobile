# Working agreement for this repo

## Git

- Fetch, then branch fresh off `origin/develop` as `feature/<kebab-case>`; never stack on an old feature branch that may already be merged.
- Every change, even a one-line CI fix, goes through a PR into `develop` (not `main`); never push directly. A direct push once landed ahead of a real fix, which then silently never shipped.
- Commits: imperative, prefixed `feat`/`fix`/`chore`/`docs`; explain *why* in the body when the diff doesn't.

## Code

- Run `npx jest` before opening a PR or reporting a task done; CI only typechecks.
- Check `FEATURE_MAP.md` before searching the codebase. When adding or significantly changing a feature, update its directory, entry route, `testID`s/selectors and verification command there.
- Feature code lives in `src/features/<feature-name>/`; move it to `src/shared/` only when more than 2 features use it.
- Reuse shared UI (`FilterChip`, `SettingsRow`, the toast pattern in `src/shared/ui/state/` + `src/shared/ui/components/*Toast.tsx`) instead of hand-rolling a shape that exists.
- Icon names must be in the `MAP` in `src/shared/ui/components/Icon.tsx`; unknown names compile and silently render the tag icon.
- Smallest diff that fixes the root cause: fix a shared function once, not in each caller. No speculative abstractions or historical comments ("Updated per review").
- No new dependency if the standard library, an installed package or a native feature covers it.
- Keep user-facing copy to one short line.

## EAS

- Always pass `eas update` both `--channel <name>` and a matching `--environment <name>` (`preview` or `production`); without `--environment` the bundle silently falls back to hardcoded defaults. This has broken production.
- A channel must be linked to its branch (`eas channel:edit <name> --branch <name>`) or published updates silently never reach devices.
- OTA ships JS/assets only. Native modules, SDK bumps, permissions, app icon and splash changes need a new `eas build` and reinstall.
- Run the manual GitHub Actions from the branch that has your change; the dropdown defaults to `develop`.

## Config and secrets

- `EXPO_PUBLIC_*` values live in EAS Environment Variables on expo.dev, per environment (`preview` / `production`).
- Backend secrets (`DB_PASSWORD`, `JDBC_URL`, `GEMINI_API_KEY`, JWT secrets) stay in Render's Environment tab; never copy one to GitHub Actions unless a workflow must call the DB or a third-party API directly.
- Never commit `.env` files or put real values in `.env.example`.

## Backend

- Render's free tier sleeps after ~15 min idle and takes 30-60s to wake. Keep the 60s startup timeout in `src/shared/api/client.ts` and never add automatic replays: they duplicate work still running.
- If "Describe your filter" starts returning 404, check Render's logs for `Gemini call failed: model=...` before debugging code; usually `AI_MODEL` is stale.
