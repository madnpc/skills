---
name: tdd
description: "测试驱动开发、核心规则及高风险回归的测试先行修复。Use for test-first changes and red-green cycles at public interfaces."
---

# Test-Driven Development

## 输出语言

默认使用简体中文与用户沟通，并以简体中文编写测试策略、测试说明和实现总结。用户明确指定其他语言或既有文档语言另有约定时，遵从该约定；代码、命令、产品名和必须保持原文的引用不强行翻译。

TDD is the red → green loop. This skill is the reference that makes that loop produce tests worth keeping: what a good test is, where tests go, the anti-patterns, and the rules of the loop. Every section applies on every cycle — consult them before and during the loop, not after.

When exploring the codebase, read `GLOSSARY.md` (or the existing `CONTEXT.md`) so test names and interface vocabulary match the project's domain language, and respect ADRs in the area you're touching.

## What a good test is

Tests verify behavior through public interfaces, not implementation details. Code can change entirely; tests shouldn't. A good test reads like a specification — "user can checkout with valid cart" tells you exactly what capability exists — and survives refactors because it doesn't care about internal structure.

See [tests.md](tests.md) for examples and [mocking.md](mocking.md) for mocking guidelines.

## Seams — where tests go

A **seam** is the public boundary you test at: the interface where you observe behavior without reaching inside. Tests live at seams, never against internals.

Prefer an existing public interface that exercises the requested behavior. Reuse project test conventions and proceed when the contract is clear. If a choice changes the business contract, critical coverage or cost materially and the project cannot resolve it, ask about that choice. Explain what the proposed boundary catches and misses. Never weaken an assertion to fit the implementation.

If interface design is in question, consult `codebase-design` as a vocabulary reference.

## Anti-patterns

- **Implementation-coupled** — mocks internal collaborators, tests private methods, or verifies through a side channel (querying the database instead of using the interface). The tell: the test breaks when you refactor but behavior hasn't changed.
- **Tautological** — the assertion recomputes the expected value the way the code does (`expect(add(a, b)).toBe(a + b)`, a snapshot derived by hand the same way, a constant asserted equal to itself), so it passes by construction and can never disagree with the code. Expected values must come from an independent source of truth — a known-good literal, a worked example, the spec.
- **Horizontal slicing** — writing all tests first, then all implementation. Bulk tests verify _imagined_ behavior: you test the _shape_ of things rather than user-facing behavior, the tests go insensitive to real changes, and you commit to test structure before understanding the implementation. Work in **vertical slices** instead — one test → one implementation → repeat, each test a **tracer bullet** that responds to what the last cycle taught you.
- **测试替身失真（Mock drift）** — 边界 mock 返回、抛出或写入真实依赖不会产生的内容，导致测试只验证了不存在的行为。mock 的行为也必须有独立事实来源，例如录制的真实响应、依赖的文档或类型定义、契约测试。

## Rules of the loop

- **Red before green.** Write the failing test first, then only enough code to pass it. Don't anticipate future tests or add speculative features.
- **One slice at a time.** One seam, one test, one minimal implementation per cycle.
- **Refactoring is not part of the loop.** It belongs to the review stage after the loop — collect refactor candidates and handle them in code review — not the red → green implementation cycle. Never refactor while RED.
