# 05 Cockpit mount and hoods
Recommendation: adopt. Effort: S.

## Goal
The bike computer sits on an out-front mount joined to the bar (arm plus a bar clamp), instead of floating. The brake hoods become short, low rounded ends instead of tall posts. Purely visual.

## Upstream commits
- `adc80ad` Cockpit: an out-front mount joins the bike computer to the bar
- `f24bfbe` Cockpit: short, low brake hoods in place of the tall ones

## Upstream code (verbatim, 4ca39d8)
`upstream 4ca39d8:index.html L2818–2825`
```js
  for (const sx of [-1, 1]) {                              // brake hoods: short and low, a rounded end to each side of the bar, not a post
    const hood = new THREE.Mesh(new THREE.CapsuleGeometry(0.0165, 0.03, 6, 14), gloss);
    hood.position.set(sx * 0.208, -0.002, -0.108); hood.rotation.x = -1.35; rig.add(hood);
  }
  const stem = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.03, 0.12), gloss); stem.position.set(0, -0.004, 0.06); rig.add(stem);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.009, 0.085), gloss); arm.position.set(0, 0.012, -0.036); arm.rotation.x = 0.33; rig.add(arm);   // the out-front mount, from the bar to the computer
  const clamp = new THREE.Mesh(new THREE.CylinderGeometry(0.0175, 0.0175, 0.03, 16).rotateZ(Math.PI / 2), gloss); rig.add(clamp);
  const unit = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.012, 0.092), gloss); unit.position.set(0, 0.03, -0.075); unit.rotation.x = 0.4; rig.add(unit);
```

Ours, `src/scene/cockpit.ts` L20–25: same hood loop with the old `CapsuleGeometry(0.018, 0.075, 6, 14)`, `position.set(sx * 0.207, 0.022, -0.115)`, `rotation.x = -1.0`; same `stem` and `unit`; no `arm` or `clamp`. Materials `gloss`, `tape` are identical, `rig` likewise.

## Target files
| Path | New/changed | What |
|---|---|---|
| `src/scene/cockpit.ts` | changed | hood numbers; add `arm` and `clamp` after `stem` (L24) |

## Steps
1. `src/scene/cockpit.ts` L20–23: replace with upstream L2818–2821 verbatim.
2. After L24 (`stem`), insert upstream L2823–2824 (`arm`, `clamp`) verbatim. The `rig.traverse` at L29 already sets `receiveShadow` on the new meshes.

## Tests
- None new. `e2e/smoke.spec.ts` (draws, luma spread) and `e2e/frame.spec.ts` cover that the frame still renders.

## DESIGN.md impact
None: scene colours are exempt, and no new colour is used.

## window.ride / DOM IDs
None.

## Roadmap conflicts
- 06 look-around moves `rig` from the camera to a `body` group; independent of these meshes. Order does not matter.
- M6b minimap and HUD: no overlap.

## Risks
- Two more meshes, trivial cost.
- `?scenery=nobars` hides `bars.rig` (`src/main.ts` L120); the new meshes are children of `rig`, so they hide too.

## Acceptance
- `npm run verify` passes.
- Manual: look at the cockpit at `/` and `/?course=leckhampton`: computer joined to bar, hoods low and short, no z-fighting with the tape.
