---
name: diagnosing-bugs
description: "排查根因不明、反复出现、跨组件的故障或性能回归。Diagnose complex or intermittent failures. 已知原因且可直接验证的小修复跳过。"
---

# Diagnosing Bugs

A discipline for hard bugs. Adapt the investigation to available evidence and explain any gaps in verification.

## 输出语言

默认使用简体中文与用户沟通，并以简体中文编写诊断记录和结论。用户明确指定其他语言或既有文档语言另有约定时，遵从该约定；代码、命令、产品名和必须保持原文的引用不强行翻译。

When exploring the codebase, read `GLOSSARY.md` (or the existing `CONTEXT.md`) to get a clear mental model of the relevant modules, and check ADRs in the area you're touching.

## Redact

This skill has you show commands, outputs, and captured artifacts. **Redact every secret first**: write `<REDACTED>` in its place. Build loops against environment variables so credentials stay in the environment rather than in what you show. Captured artifacts can carry authentication headers; quote only the lines that carry the diagnostic signal.

If redaction hides a necessary signal, seek a safe local check or request a sanitized observation.

## Quick triage

Do not start the full loop for an immediately evident, single-line error when one surgical correction has an obvious verification command. Make that minimal correction and run the verification.

Use the full loop below when the correction fails, the root cause is uncertain, the problem recurs or flakes, the symptom crosses component boundaries, or performance regresses. Do not guess once those conditions apply.

## Phase 1 — Build a feedback loop

Prefer a fast check that fails on the reported symptom. Use code, history and redacted evidence to design it. Match the cost of reproduction to risk and the value of the next observation.

### Ways to construct one — try them in roughly this order

1. **Failing test** at whatever seam reaches the bug — unit, integration, e2e.
2. **Curl / HTTP script** against a running dev server.
3. **CLI invocation** with a fixture input, diffing stdout against a known-good snapshot.
4. **Headless browser script** (Playwright / Puppeteer) — drives the UI, asserts on DOM/console/network.
5. **Replay a captured trace.** Save a redacted real network request / payload / event log to disk; replay it through the code path in isolation. Do not persist credentials or authentication headers in the fixture.
6. **Throwaway harness.** Spin up a minimal subset of the system (one service, mocked deps) that exercises the bug code path with a single function call.
7. **Property / fuzz loop.** If the bug is "sometimes wrong output", sample inputs within a safe budget and save a failing seed.
8. **Bisection harness.** If the bug appeared between two known states (commit, dataset, version), automate "boot at state X, check, repeat" so you can `git bisect run` it.
9. **Differential loop.** Run the same input through old-version vs new-version (or two configs) and diff outputs.
10. **HITL bash script.** Last resort. If a human must click, drive _them_ with this skill's [scripts/hitl-loop.template.sh](scripts/hitl-loop.template.sh) so the loop is still structured. Captured output feeds back to you.

### Tighten the loop

Treat the loop as a product. Once you have _a_ loop, **tighten** it:

- Can I make it faster? (Cache setup, skip unrelated init, narrow the test scope.)
- Can I make the signal sharper? (Assert on the specific symptom, not "didn't crash".)
- Can I make it more deterministic? (Pin time, seed RNG, isolate filesystem, freeze network.)

A 30-second flaky loop is barely better than no loop; a 2-second deterministic one is tight — a debugging superpower.

### Non-deterministic bugs

Measure the failure rate under controlled conditions. Use bounded repetitions in an isolated environment where safe. Compare before and after under the same conditions and report sample sizes. A short clean run can be inconclusive.

### Choose the evidence path

- With a runnable check, capture the command and redacted failure, then continue to Phase 2. Prefer an unattended check that distinguishes the exact symptom from unrelated failures.
- If reproduction is unavailable, document the attempts and use logs, traces, history or static analysis to develop testable predictions in Phase 3. Return to Phase 2 if a check becomes possible.
- If a missing observation blocks progress, request the specific sanitized evidence or access needed. Obtain authorization before production instrumentation. Continue independent checks.

## Phase 2 — Reproduce + minimise

Run the loop. Watch it go red — the bug appears.

Confirm:

- [ ] The loop produces the failure mode the **user** described — not a different failure that happens to be nearby. Wrong bug = wrong fix.
- [ ] The failure is reproducible across multiple runs (or, for non-deterministic bugs, reproducible at a high enough rate to debug against).
- [ ] You have captured the exact symptom (error message, wrong output, slow timing) so later phases can verify the fix actually addresses it.

### Minimise

Once it's red, shrink the repro to the **smallest scenario that still goes red**. Cut inputs, callers, config, data, and steps **one at a time**, re-running the loop after each cut — keep only what's load-bearing for the failure.

Why bother: a minimal repro shrinks the hypothesis space in Phase 3 (fewer moving parts left to suspect) and becomes the clean regression test in Phase 5.

Stop reducing once further cuts would lose the symptom or add little diagnostic value.

## Phase 3 — Hypothesise

Rank plausible causes by evidence. Test the prediction that best distinguishes them at reasonable cost. Look for counterevidence even when only one explanation fits.

Each hypothesis must be **falsifiable**: state the prediction it makes.

> Format: "If <X> is the cause, then <changing Y> will make the bug disappear / <changing Z> will make it worse."

If you cannot state the prediction, the hypothesis is a vibe — discard or sharpen it.

Share competing explanations when user knowledge could change the investigation. Proceed with available checks.

## Phase 4 — Instrument

Each probe must map to a specific prediction from Phase 3. **Change one variable at a time.**

Tool preference:

1. **Debugger / REPL inspection** if the env supports it. One breakpoint beats ten logs.
2. **Targeted logs** at the boundaries that distinguish hypotheses.
3. Never "log everything and grep".

**Tag every debug log** with a unique prefix, e.g. `[DEBUG-a4f2]`. Cleanup at the end becomes a single grep. Untagged logs survive; tagged logs die.

**Perf branch.** For performance regressions, logs are usually wrong. Instead: establish a baseline measurement (timing harness, `performance.now()`, profiler, query plan), then bisect. Measure first, fix second.

## Phase 5 — Fix + regression test

Before changing behavior, identify evidence linking the cause to the symptom. If only conjecture remains, report the uncertainty and the next discriminating check.

Write the regression test **before the fix** — but only if there is a **correct seam** for it.

A correct seam is one where the test exercises the **real bug pattern** as it occurs at the call site. If the only available seam is too shallow (single-caller test when the bug needs multiple callers, unit test that can't replicate the chain that triggered the bug), a regression test there gives false confidence.

**If no correct seam exists, that itself is the finding.** Note it. The codebase architecture is preventing the bug from being locked down. Flag this for the next phase.

If a correct seam exists:

1. Turn the minimised repro or a representative captured case into a failing test at that seam.
2. Watch it fail. If you forced the failure by mutating code or a fixture, diff against a pristine copy to confirm that the intended mutation landed before trusting the result.
3. Apply the fix.
4. Watch it pass.
5. Re-run the original scenario when available. Otherwise state what the substitute check establishes and what remains unverified.

## Phase 6 — Cleanup + post-mortem

Before reporting results, separate confirmed cause, suspected cause and remaining uncertainty. Claim a verified fix only with evidence for the original symptom. Record any unavailable checks as gaps.

- [ ] Original symptom checked against the fix, with comparable evidence for intermittent failures
- [ ] Regression test passes (or absence of seam is documented)
- [ ] All `[DEBUG-...]` instrumentation removed (`grep` the prefix)
- [ ] Throwaway prototypes deleted (or moved to a clearly-marked debug location)
- [ ] Report the evidence for the diagnosis in the result and in any requested commit or PR

**Then ask: what would have prevented this bug?** If the answer involves architectural change (no good test seam, tangled callers, hidden coupling) suggest a separate `codebase-design` review without expanding the fix. Make the recommendation **after** the fix is in, not before — you have more information now than when you started.
