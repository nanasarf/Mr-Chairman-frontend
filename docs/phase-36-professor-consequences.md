# Phase 36 — Professor participant diagnostics (first increment)

Base: frontend migration/mr-chairman at f5134c6fbff965dfbd4c7aba41425cb434f59ba1. This increment is published to frontend PR #2 on migration/mr-chairman through the authenticated GitHub web interface. The PR remains open and unmerged.

## Behavior

The professor's existing meeting selector now includes “Who was affected?” alongside vote counts and loan forecast accuracy:

- Print works: affordable financing and extra-shift counts, each with the number of verified saved runs at that meeting.
- Households: mean spending and saving for the illustrative household week.
- Cafés: mean diners per run.
- Markets: mean per-meeting stock return and two-year yield.
- Government: mean fiscal demand support, only for applicable scenario meetings.
- Trade: mean net-trade demand contribution, only when the trading partner participates.

Partial submissions contribute only to meetings actually reached. Invalid runs and completed submissions whose scores disagree with authoritative results are excluded under the existing worker verification rule. No names or additional personal information enter the worker.

These fictional outcomes remain ungraded. The existing official loan-forecast score is unchanged. Market gains, prosperity and simulated employment do not grant points. New scoring criteria require separate academic review.

A new classroom snapshot clears the previous analysis while recalculating. Late worker responses from a previous snapshot are ignored, preventing stale class results from reappearing.

## Validation

Production TypeScript/Vite build passed (109 modules). The text-only checkout still emits the known /0.webp warning; binary media remain in the upstream repository.

The episode and DOM suite passed, including new professor aggregation checks across all 105 assignment windows: completed/partial denominators, participant availability, grade isolation, rejected score mismatches and input immutability. Three focused React tests cover meeting selection, conditional participants, stale workers and retry behavior. The existing 20 chairman UI tests also passed.

The full frontend suite passed all 258 tests with `--maxWorkers=2`. An initial default-concurrency run had one timeout in an unchanged session-recovery test; that test passed alone, and the complete lower-concurrency rerun passed without changing the test or recovery implementation. Visual desktop/mobile, screen-reader and live two-account classroom checks remain open. This increment does not claim to complete those release gates.

## Roadmap continuity

The accepted sequence remains: 28 macro consequences; 29 scenario participants; 30 behavioral feedback; 31 stock/bond/credit reactions; 32 household/firm decisions; 33 government/international responses; 34 animated environment; 35 interactive cause and effect; 36 scoring and professor analytics.

This is the first Phase 36 increment. Phase 35 remains published and unmerged. Visual and classroom acceptance are still needed for release; local development does not satisfy those gates.

## Individual student review

The meeting summary now includes an optional student selector alongside the class aggregate. Verified completed and partial official submissions are available. The individual view shows that meeting's target, loan forecast result and participant consequences. Completed authoritative forecast scores appear separately; unfinished submissions show saved-vote progress without a provisional final score. A missing meeting displays “No saved vote” rather than projecting a future decision. Practice work and simulated prosperity remain outside official grading.

The worker emits compact per-student meeting summaries derived from the same reaction records used in class aggregation. No names are sent to the worker; the existing professor roster supplies labels. Invalid submissions and completed score mismatches are excluded from both individual and aggregate views. Old worker replies remain fenced when classroom snapshots change.

Validation: 24 focused React tests passed, along with individual-output parity checks across all 105 assignment windows, the complete episode/DOM suite and production build. The full regression suite passed all 259 tests with --maxWorkers=2. Live and visual acceptance remain pending.
