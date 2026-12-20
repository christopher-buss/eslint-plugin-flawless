# flawless rule benchmarks

Wall-clock benchmarks for the plugin's rules, driven by
[`eslint-rule-benchmark`](https://github.com/azat-io/eslint-rule-benchmark),
plus a CodSpeed trial (`codspeed.ts`, see below). All `eslint-rule-benchmark`
fixtures share one `config.ts`:

- **`arrow-return-style`** gets a detailed, multi-case profile. Its predecessor
  (`eslint-plugin-arrow-return-style-x`) had pathological performance from
  spawning Prettier workers, so each case isolates a code path to keep the
  oxfmt-worker path honest.
- **`no-floating-point-equality`** gets generated hot-path fixtures, each run
  against the rule and an empty-rule parser baseline. A pinned Sonar S1244
  adapter can be included for identical-fixture comparisons.
- **`no-redundant-type-annotation`** gets typed detection, parser-baseline, and
  autofix timings. It also participates in the rule-time growth check.
- **`no-incompatible-assertion-types`** gets typed detection and parser-baseline
  timings on a file of non-assertion calls (the rule cost should stay near the
  baseline) and a file of equality assertions. It also participates in the
  growth check.
- **Every other rule** gets one coarse run — enough to catch a gross regression,
  not to attribute cost to a code path.
- **Benchmarked rules** also get a growth check (`scaling.ts`) that fails on
  super-linear (e.g. O(n²)) rule time, which a fixed-size fixture cannot show.

`shared.ts` holds helpers for `codspeed.ts`, `scaling.ts`, and
`type-annotation.ts`: the tsconfig parse, the per-rule config, and the report
check.

## Running

```sh
pnpm bench           # `prebench` builds first; see below for why that matters
pnpm bench:scaling   # growth check; also builds first
pnpm bench:codspeed  # CodSpeed trial as plain tinybench; also builds first
```

For annotation timings over a real project, a separate runner is available:

```sh
pnpm exec tsx benchmark/type-annotation.ts path/to/tsconfig.json
pnpm exec tsx benchmark/type-annotation.ts path/to/tsconfig.json path/to/baseline/rule.ts
pnpm exec tsx benchmark/type-annotation.ts --scaling
```

This measures the complete rule through ESLint's timing API, reports slow files,
and checks increasing candidate counts. Run comparisons sequentially in fresh
processes; the rule uses the source implementation so rebuilding is unnecessary.

`pnpm bench` runs `prebench` (`nr build`) first, and that is not optional.
`arrow-return-style` locates its oxfmt worker relative to `import.meta.url`, and
only the built layout resolves it to `dist/rules/arrow-return-style/worker.mjs`.
With a stale or missing build the worker silently fails open (every consult
returns "fits", no oxfmt call), so the `useOxfmt:true` cases would report the
no-worker cost and quietly lie. The benchmark points `rulePath` at
`dist/index.mjs` on purpose, so it measures the exact artifact users install; the
build also produces the `dist` module `config.ts` imports for its coverage check.

The detailed arrow fixtures under `cases/` are generated — edit
`generate-cases.mjs` and re-run `node benchmark/generate-cases.mjs`, not the
fixtures by hand. The coarse fixtures under `cases/all/` are hand-written.

## All-rules coarse pass

`config.ts` walks a `COARSE` manifest, one entry per rule, each pointing at a
hand-written fixture in `cases/all/<rule>.tsx` sized so its median lifts clear of
sub-millisecond noise. A rule that only reports with options (naming-convention,
…) passes them through the manifest, mirroring its eslint config shape. A typed
rule (no-ignored-return, no-conditional-empty-object-spread) points at a fixture in `cases/typed/` instead, so it
gets a program; `scaling.ts` builds one for every fixture there.
`max-files-per-directory` reports only on the file that sorts first in its
directory, so its fixture lives in its own folder,
`cases/max-files-per-directory/`.

Coverage is enforced: `config.ts` cross-checks the manifest against the built
plugin's rule list and, if a rule is neither profiled in detail, present in
`COARSE`, nor a documented `UNSUPPORTED` exemption, prints the gap and sets a
non-zero exit — so a new rule cannot silently skip benchmarking. It flags rather
than throws, so the benchmarks that _can_ run still produce numbers; only the
exit code (and CI status) goes red.

The remaining `UNSUPPORTED` exemptions are:

- `prefer-read-only-props`, `no-materialized-filter-map`, and `no-unknown-returns`
  still need dedicated typed fixtures. The harness now supports real paths and
  typed projects; these rules have not yet been added to the typed manifest.
- `toml-sort-keys`, `yaml-block-key-blank-lines`, and
  `yaml-sort-sequence-by-key` lint TOML/YAML, whose extensions are absent from
  the tool's `SUPPORTED_EXTENSIONS` (js/ts/jsx/tsx, plus astro/svelte/vue).
- `no-redundant-tsconfig-options` lints JSON, also outside those extensions.

## Typed annotation benchmarks

`no-redundant-type-annotation` appears in the same bot report as the other rules.
Its five generated fixtures cover files without annotations, 10 safe variable
removals, 40 candidates exceeding the per-pass verification budget, contextual
parameter removals, and loop annotations that must be retained. Regenerate with
`node benchmark/generate-type-annotation-cases.mjs`.

Each fixture has a **flawless, detection** row and a **typed parser baseline**
row over identical text and compiler options. Their medians measure total warm
lint cost per file; subtract the baseline median to estimate the rule's added
cost. Small differences within the reported deviation are noise. **Flawless,
autofix** rows measure the entire fix loop, including re-parsing and re-checking
after edits. The dense fixture reports all 40 candidates, but only 10 carry a fix,
because verification accepts at most 10 candidates per pass; the fix loop needs
multiple passes.

Program setup occurs before timed iterations. These are steady-state editor/CI
timings, not cold project startup or a prediction for an arbitrary project. The
standalone `type-annotation.ts` runner in "Running" measures a supplied real project.

The harness patch keeps both the original file path (for ESLint and TypeScript)
and the short filename (for the report). Only `cases/typed/*.ts` loads the typed
tsconfig; existing untyped fixtures keep their parser settings. The typed parser
uses a persistent project in local and CI runs. Automatic single-run inference
is disabled so repeated parses keep the fixture's imported types. Initialization
uses a real fixture. Fatal parser errors or
benchmark task errors fail CI rather than silently dropping report rows.

Before timing, `config.ts` checks expected report counts and ensures all fixes
settle. The growth check uses an expanded in-memory typed program and measures
only the rule's time via ESLint stats, excluding parser time.

```sh
BENCH_RULES=no-redundant-type-annotation pnpm bench
BENCH_RULES=no-redundant-type-annotation pnpm bench:scaling
```

## Growth check

`scaling.ts` repeats each fixture 2 and 128 times in one file (imports hoisted
once, so it models one module growing) and measures only the rule's own time
via ESLint `stats`, excluding parse. It reports growth: per-copy time at x128
over per-copy time at x2. A linear rule stays near 1 (up to ~5 from GC and
repeated top-level bindings); an O(n²) rule approaches 64. Over 8 fails, after
one re-measure to absorb a noisy runner. Rules on the `COARSE` manifest
(`coarse.ts`) are checked, plus `arrow-return-style` (`useOxfmt:false`) and
`no-floating-point-equality` on their realistic fixtures, the typed
`no-redundant-type-annotation` removal fixture, and the typed
`no-incompatible-assertion-types` assertion fixture.

Unlike wall-clock medians, growth is a ratio on the same machine, so runner
speed cancels out and CI can gate on it.

The usual cause is a per-node scan of something that grows with the file:

- `findVariable(scope, node)` from `@typescript-eslint/utils`/eslint-utils
  calls `getInnermostScope`, which walks every child scope linearly — module
  scope has one per top-level function or callback. When `scope` came from
  `sourceCode.getScope(node)` it is already innermost, so pass `node.name`.
- Regexes over `sourceCode.text`, or walks of `ast.body` / `scope.through`,
  per reported node. Compute once per file and cache.

## CodSpeed (trial)

`codspeed.ts` runs a few rules through tinybench with the CodSpeed plugin.
`.github/workflows/codspeed.yaml` runs it in CodSpeed's simulation mode on every
push to main, on PRs that change the paths in its filter, and on manual runs.
CodSpeed comments on the PR with the change against main.

Simulation mode counts CPU instructions under Valgrind, not wall time, so the
numbers are stable on shared runners. V8 runs with optimization off there, so
use the numbers to compare a PR with main, not as production speed.

Each task times `linter.verify` on a `SourceCode` that a `beforeEach` hook
parses first, so parse is excluded. Typed subjects also get a new program (and
type checker) per iteration. The timed `linter.verify` call also normalizes and
validates the plain config object on each call (ESLint does not export
`FlatConfigArray` for pre-building); that cost is constant and the same for
base and PR, so it only dilutes the percentage. Before timing, the script checks that each subject
reports, and that the oxfmt worker returns a verdict.

Subjects (`SUBJECTS` in `codspeed.ts`):

- `naming-convention` and `no-ignored-return` (typed), from `COARSE`.
- `arrow-return-style` on `realistic.ts` with `useOxfmt:false`.
- `arrow-return-style` on `over-limit-distinct.ts` with `useOxfmt:true`. The
  oxfmt cache is warm when timing starts.

Locally, without CodSpeed, it runs as plain tinybench and prints a table:

```sh
pnpm bench:codspeed
```

This is a trial. `scaling.ts` stays the gate.

## CI

`.github/workflows/benchmark.yaml` runs on PRs that touch `src/`, `benchmark/`,
the harness patch, or the build/dependency/tsconfig files, and `eslint-rule-benchmark`
posts the results as a single (auto-updated) PR comment.

Only affected rules run. `affected-rules.mjs` diffs the PR against its base and
maps each changed file to a rule: `src/rules/<rule>/**` and
`benchmark/cases/all/<rule>.tsx` to that rule, `cases/max-files-per-directory/**`
to `max-files-per-directory`, `cases/floating-*.ts` to
`no-floating-point-equality`, `cases/typed/annotation-*.ts` to
`no-redundant-type-annotation`, `cases/typed/assertion-*.ts` to
`no-incompatible-assertion-types`, other `cases/*.ts` to `arrow-return-style`. Specs,
Markdown, and `benchmark/codspeed.ts` are ignored. Anything shared (`src/rules/shared`, `src/utils`, the
plugin entry, the benchmark config, the patch, dependencies) runs every rule.
The result reaches `config.ts` as `BENCH_RULES`; when it names no benchmarked
rule, `config.ts` exits after the coverage gate and the PR comment keeps its
previous results. Locally, `BENCH_RULES=purity,react-namespace pnpm bench`
narrows the same way; unset runs everything. The **timings are informational** — GitHub-hosted
runners are too noisy for absolute wall-clock times to gate a merge, so the job
never fails on a slowdown. It does fail on the coverage gate above (a rule with
no fixture), which is intended: that is a config error to fix, not a measurement.
It also runs the growth check on the same affected rules, which does gate: a
super-linear rule fails the job.
Reading it: eyeball the comment on rule-touching PRs; for the arrow rows watch
the `useOxfmt:true` cache-miss row and its multiple over the pure row, not the
raw millisecond count. Posting the comment needs repo Actions settings to allow
the workflow token to write pull requests.

## What each case isolates

The runner lints each fixture with `fix: true`, reusing one ESLint instance
across warmup + measured iterations, so numbers are the **warm, steady-state**
cost. The worker's one-time cold start is spawned during warmup and discarded by
outlier filtering — this benchmark does not measure cold start.

| Case                                  | Path exercised                                                                                                                                              |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| no-violation implicit                 | Pure AST math. No report, worker never consulted — the rule's floor.                                                                                        |
| block → implicit fixes                | The fixer + ESLint fix-loop on the block→implicit path. No worker.                                                                                          |
| over-limit distinct, `useOxfmt:false` | Over-limit reports via pure line-length math, no worker. Baseline for the next row.                                                                         |
| over-limit distinct, `useOxfmt:true`  | Same input, but every arrow is a distinct statement → every consult is a **cache miss**. Worst case for the worker.                                         |
| over-limit repeated, `useOxfmt:true`  | Textually identical arrows (bare blocks reuse `const x` legally) → same `statementOf` text + `arrowIndex`, so all but the first consult are **cache hits**. |
| realistic mixed                       | Mostly valid short arrows with a scatter of fixes and a few consults — a typical module linted on save.                                                     |

Read the worker's cost as `useOxfmt:true` minus `useOxfmt:false` on the distinct
case. Read the per-file cache's payoff as distinct-vs-repeated at `useOxfmt:true`.

## Reference numbers

AMD Ryzen 9 9950X3D, Node 24.16, ESLint 9.39.4, `eslint-rule-benchmark` 0.8.0
(median time per lint; lower is better):

| Case                                              | Median  |
| ------------------------------------------------- | ------- |
| no-violation implicit (60 arrows)                 | ~2.8 ms |
| block → implicit fixes (60 arrows)                | ~24 ms  |
| over-limit distinct, `useOxfmt:false` (40 arrows) | ~24 ms  |
| over-limit distinct, `useOxfmt:true` (40 arrows)  | ~42 ms  |
| over-limit repeated, `useOxfmt:true` (40 arrows)  | ~25 ms  |
| realistic mixed (120 arrows)                      | ~33 ms  |

Takeaways:

- **The worker is cheap and bounded.** 40 distinct cache-miss consults add
  ~16 ms over the pure path (~0.4 ms amortized per consult) — nothing like the
  predecessor's Prettier-worker pathology.
- **The cache erases it for repeats.** The repeated case (~25 ms) matches the
  no-worker baseline: 40 consults collapse to one.
- **Most of the non-floor cost is ESLint's autofix loop, not the rule.** The
  no-violation floor is ~2.8 ms; the fix-loop cases sit at ~24 ms with the
  worker disabled, because ESLint re-parses and re-lints after each fix pass.
  That overhead is inherent to autofix, not the oxfmt bridge.

## `no-floating-point-equality` comparison

The generated `floating-*.ts` fixtures cover call-heavy files, recognized
assertion imports with unrelated calls, exact/inexact literals, deep repeated
const chains, increasing arithmetic depth, matching and near-miss indirect
comparisons, assertions, switches, and a realistic mix. `config.ts` verifies the
expected diagnostic count for every fixture before timing starts.

Every fixture has an empty-rule row. Read rule-added time as:

```text
implementation median - parser-baseline median
```

Subtraction is meaningful only when the difference is larger than observed
run-to-run noise. Raw medians remain useful as a regression guard, especially
for realistic mixed files.

To compare an external implementation without tracking its licensed source,
point `SONAR_S1244_RULE_PATH` at an ESLint rule module:

```powershell
$env:SONAR_S1244_RULE_PATH = "D:\tmp\SonarJS-a84a4b\s1244-adapter.ts"
pnpm bench
```

The reference comparison used SonarJS commit
`a84a4ba42866d36fecc98746032fdb962d0a7ed3` from a sparse temporary checkout.
The adapter only default-exported the pinned S1244 `rule`; the checkout and its
generated metadata shim remained outside this repository.

### Reference comparison

AMD Ryzen 9 9950X3D, Node 24.16, ESLint 9.39.4. Three warm rounds, 30 measured
iterations per row. Values below are median-of-round medians. “Added” values
subtract the matching empty-rule median; tiny or negative values are parser
noise.

| Fixture                            | Flawless raw | Sonar raw | Flawless added | Sonar added |
| ---------------------------------- | -----------: | --------: | -------------: | ----------: |
| Call-heavy, no assertions          |      5.38 ms |  14.94 ms |          noise |     8.32 ms |
| Recognized import, unrelated calls |      5.99 ms |  13.81 ms |        0.26 ms |     8.08 ms |
| Direct exact/inexact literals      |      9.31 ms |   9.75 ms |        0.12 ms |     0.56 ms |
| Deep repeated const chains         |     26.20 ms |  33.88 ms |        5.81 ms |    13.49 ms |
| Increasing arithmetic depth        |     27.09 ms |  32.88 ms |        0.69 ms |     6.47 ms |
| Assertion-heavy                    |      6.60 ms |   8.95 ms |        0.75 ms |     3.10 ms |
| Switch-heavy                       |      5.46 ms |   8.22 ms |        0.73 ms |     3.49 ms |
| Realistic mixed                    |      8.58 ms |   9.36 ms |        1.80 ms |     2.58 ms |

The long-operand indirect case was initially within noise and once slower. Its
token comparison was changed to cache token-value arrays instead of allocating
joined strings; a post-change confirmation measured 18.47 ms for Flawless and
19.33 ms for Sonar. The clearest hot-path wins are import/call scanning,
assertions, const chains, arithmetic depth, and switches. The realistic mixed
case did not materially regress across the warm rounds.
