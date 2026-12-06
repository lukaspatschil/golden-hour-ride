// Connect a rider's Strava account (OAuth start, callback, status). See ../_shared/strava.ts.
import { connect, envOf } from '../_shared/strava.ts';

Deno.serve(req => connect(req, envOf()));
