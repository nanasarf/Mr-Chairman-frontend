# Phase 35 — Participant cause and effect

Base: frontend PR #2, migration/mr-chairman, commit 7e1eb39e27c2f169ccfc8025bfbd7030cb22f19e. The cumulative patch applies directly to this base; it replaces earlier Phase 35 patches rather than stacking on them.

## Behavior

Expandable participant traces sit beneath the living economy scene in results, rate comparisons and replay. Bank, print works, retiree, household, café and markets explain current values through ordered causal steps. Government and trading partner appear only in scenario meetings that include them.

The household, print works, café, markets and conditional trade area are keyboard accessible scene links. Selecting one opens its explanation and focuses its summary. Summaries have a 44px minimum height. Replay retains expanded panels and zoom, rebuilding content from the selected decision prefix. Missing or detached scene targets fail safely.

Existing deterministic model outputs supply all explanations. Simulation rules, grades, submissions and network behavior are unchanged. Explanations distinguish current responses from earlier shifts and delayed foreign responses. Supplementary behavior is labeled fictional and ungraded.

## Verification

- Production build passed: TypeScript and Vite, 109 modules. The recovered checkout contains text source but omits binary media; Vite warned about /0.webp, which exists in the upstream repository and resolves at runtime in a complete checkout.
- Full frontend suite passed: all 255 tests. The earlier 45-test assignment, routing and access-boundary subset also passed. A contract hash check initially caught an extra trailing newline introduced during checkout restoration; restoring the exact upstream bytes resolved it without a project-code change.
- Episode suite passed, including causal traces over 210 regular/stress assignment timelines and checks for prefix replay, conditional actors and unchanged grade state.
- Real DOM interaction checks passed for scene click handlers, default prevention, focus transfer, conditional actors, replay expansion and zoom retention. The actual replay slider and all available rate-comparison buttons were exercised; explanations used the selected prefix or candidate decision, while saved ballots and network messages remained unchanged. These checks use jsdom; they do not measure layout or emulate a screen reader.
- JavaScript syntax and patch reverse-application checks passed.

Run `npm run test:causality` for the episode suite and DOM checks. The optional `checks/phase-35-browser.cjs` requires a working Playwright browser; set CHROMIUM_PATH if using a system binary.

## Remaining gates

Visual desktop/mobile and native keyboard browser acceptance remain open. Browser verification was attempted: the local Chromium launcher points to a missing binary, and the cloud browser could not access the local preview. The browser acceptance script has not passed here. No screen-reader or live two-account classroom claim is made.

GitHub integration denied tree and contents writes with HTTP 403. The authenticated GitHub web interface successfully published the Phase 35 source and checks to migration/mr-chairman on frontend PR #2. All six published source/check files were read back and matched the tested local copies byte for byte. The PR remains open and unmerged.

## Roadmap

Phase 34 living economy retained. Phase 35 causal explanations and automated verification implemented. Next gate: interactive desktop/mobile and classroom acceptance, then continue the wider roadmap. The cumulative patch is an offline copy of the already-published changes; do not reapply it to the updated branch.
