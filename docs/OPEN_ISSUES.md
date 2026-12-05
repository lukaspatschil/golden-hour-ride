# Open issues and decisions

Problems and decisions taken without asking during the autonomous run through the milestones of `docs/designs/group-riding.md` (from 5 December 2026). Newest at the bottom of each section.

## Decisions

- **Hosting:** Hetzner (or similar), not Spacefast. `deploy.sh` and the `spacefast` CLI are gone (commit 9224760). The site address is not fixed yet: anything that needs it (Supabase `site_url`, redirects, Strava callback) reads it from configuration instead of using `golden-hour-ride.space.fast`.

## Problems

- **Phone shifter relay unhosted:** `remote/server/index.ts` is written for Spacefast's Zero runtime and runs nowhere now. The shifter shows but does nothing.
