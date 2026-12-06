// Upload a ride to Strava as a virtual ride. See ../_shared/strava.ts.
import { upload, envOf } from '../_shared/strava.ts';

Deno.serve(req => upload(req, envOf()));
