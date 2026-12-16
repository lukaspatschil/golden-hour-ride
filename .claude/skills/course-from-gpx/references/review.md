# The review loop

Every phase (and the plan itself) ends with three reviewers. The phase is done only when **all three** answer OK
in the same round. Their notes that don't block go to `docs/OPEN_ISSUES.md`.

| Reviewer | Judges | Gets |
|---|---|---|
| **Map fidelity** | does it match the real place | reference sheet (street photo or orthophoto left, game right), the phase's measured numbers, course data, OSM / orthophoto / DSM access |
| **Look** | does it look right and better, any new ugliness | before/after shots of the fixed viewpoints, the reference sheet |
| **Code and cost** | correctness, tests, other courses untouched, ms and KB, licences | the commit(s), gate output, measured ms and KB, the pixel diff of the other courses |

## Running a round

1. Commit and push first; reviewers review a commit, not a working tree.
2. Put the review material in `tools/.cache/<phase><round>/` (gitignored, and not under `test-results/`, which the
   e2e runs clear): before/after shots, `ref/index.html` from
   `COURSE=<id> npx playwright test --project=shots e2e/ref-shots.spec.ts` then `python3 tools/ref_photos.py <id> --sheet <dir>`,
   the measurement output.
3. Start three **new** `delegate_task` calls in one turn (role `review`, the model the user confirmed). A re-check
   after a fix is a new delegate with the new commit and the old findings, never `t3_thread_send` to the old thread.
   Wait for their notifications; don't poll.
4. Any NOT OK: fix it, gate, push, then a fresh round with **all three** (a fix for one can break another's OK).
   Four rounds without three OKs: stop and ask the user. Disagreement between a reviewer and the plan's wording
   (e.g. what "16 of 20 roofs" counts) is the user's call, not yours.
5. Log the round in OPEN_ISSUES: verdicts, blocking findings, what was changed, the numbers.

## The brief

A reviewer knows only the brief. Give the goal, the commit, where the material is, what to measure, and what is
already ruled out. Don't give your conclusion. The Map reviewer especially needs the raw references, not your
reading of them. Shape that worked:

```
You are the <Map fidelity | Look | Code and cost> reviewer for commit <sha> in the repo at <worktree>.
Review only; change no tracked files; own shots into tools/.cache/review-<role>-<topic>/.

Change: <what changed and why, one paragraph, with file names and the km where it shows>.
Context: docs/designs/<id>-realism.md Phase <n> ("Done when"), docs/OPEN_ISSUES.md last entries.

Material: tools/.cache/<dir>/ (before/, after/, ref/index.html, measurements.txt).
Take more shots where you need them:
  COURSE=<id> SHOTS="km:yaw:pitch,..." OUT=<dir> npx playwright test --project=shots e2e/zz-shots.spec.ts
  (port 8792; if busy, wait and retry).

Judge: <the phase's acceptance numbers for this role, and the concrete failure modes to look for>.

End with exactly one line `VERDICT: OK` or `VERDICT: NOT OK`, blocking findings numbered before it, notes after.
```

Per role, add:
- **Map**: score each photo pair 0–3, compare before and after in the same scoring run (scores from different runs
  don't compare). Count against the plan's thresholds, and say which points are seasonal or have no usable photo.
- **Look**: score the fixed viewpoints 0–10, name the worst three, look for seams, popping, z-fighting, floating or
  sunk objects, staircased edges, colours that read wrong in golden-hour light.
- **Code**: `git show <sha>`, the gate output, `vitest` and `python3.11 -m unittest discover tools` counts, the phase's
  ms share and KB, `git diff --stat public/courses/<other courses>` empty, the pixel diff of the other courses zero,
  credits for new sources, no secrets in the diff.

`e2e/zz-shots.spec.ts` is local only; if it is missing, copy it from this skill's `scripts/zz-shots.spec.ts`. Never
commit it.
