---
name: domain-modeling
description: "统一领域术语、维护 GLOSSARY.md 或已有 CONTEXT.md、记录 ADR。Use for domain modeling, glossary maps and architecture decisions."
---

# Domain Modeling

Actively build and sharpen the project's domain model as you design. This is the *active* discipline: challenging terms, inventing edge-case scenarios, and writing the glossary and decisions down the moment they crystallise. Merely reading `GLOSSARY.md` for vocabulary is not this skill; that is a one-line habit any skill can follow. Use this skill when changing the model, not just consuming it.

## 输出语言

默认使用简体中文与用户沟通，并以简体中文编写领域术语表和 ADR。用户明确指定其他语言或既有文档语言另有约定时，遵从该约定；代码、命令、产品名和必须保持原文的引用不强行翻译。

## Existing glossary compatibility

Prefer the project's established glossary location. Reuse `CONTEXT.md` and `CONTEXT-MAP.md` when they already hold the domain model. Create `GLOSSARY.md` and `GLOSSARY-MAP.md` for new glossaries. If both naming conventions exist, follow the project's explicit canonical references and reconcile conflicting definitions before editing.

## File structure

多数仓库只有一个 DDD（领域驱动设计）意义上的**有界上下文**：在这个边界内，领域语言和模型的含义保持一致。

```
/
├── GLOSSARY.md
├── docs/
│   └── adr/
│       ├── 0001-event-sourced-orders.md
│       └── 0002-postgres-for-write-model.md
└── src/
```

If a `GLOSSARY-MAP.md` exists at the root, the repository has multiple contexts. The map points to where each one lives:

```
/
├── GLOSSARY-MAP.md
├── docs/
│   └── adr/                          ← system-wide decisions
├── src/
│   ├── ordering/
│   │   ├── GLOSSARY.md
│   │   └── docs/adr/                 ← context-specific decisions
│   └── billing/
│       ├── GLOSSARY.md
│       └── docs/adr/
```

Create files lazily: only when you have something to write. If the project has no established glossary, create `GLOSSARY.md` when the first term is resolved. If no `docs/adr/` exists, create it when the first ADR is needed.

## During the session

### Challenge against the glossary

When the user uses a term that conflicts with the existing language in `GLOSSARY.md`, call it out immediately. For example: “Your glossary defines ‘cancellation’ as X, but you seem to mean Y. Which is it?”

### Sharpen fuzzy language

When the user uses vague or overloaded terms, propose a precise canonical term. For example: “You're saying ‘account’: do you mean the Customer or the User? Those are different things.”

### Qualify generic nouns

同一上下文中，若“状态”“事件”“操作”等通用名词指代多个概念，用所属概念限定，例如“订单状态”和“支付状态”。若不同上下文已明确区分含义，各自的术语表可保留简称。

### Discuss concrete scenarios

When domain relationships are being discussed, stress-test them with specific scenarios. Invent scenarios that probe edge cases and force the user to be precise about the boundaries between concepts.

### Cross-reference with code

When the user states how something works, check whether the code agrees. If you find a contradiction, surface it: “Your code cancels entire Orders, but you just said partial cancellation is possible. Which is right?”

### Update GLOSSARY.md inline

When a term is resolved, update `GLOSSARY.md` immediately. Do not batch these updates; capture terms as they crystallise. Use the format in [GLOSSARY-FORMAT.md](./GLOSSARY-FORMAT.md).

`GLOSSARY.md` must be devoid of implementation details. Do not treat it as a specification, scratch pad, or repository for implementation decisions. It is a glossary and nothing else.

### Offer ADRs sparingly

Only offer to create an ADR when all three conditions are true:

1. **Hard to reverse**: changing the decision later would have a meaningful cost.
2. **Surprising without context**: a future reader would wonder why it was done this way.
3. **The result of a real trade-off**: genuine alternatives existed and one was chosen for specific reasons.

If any condition is missing, skip the ADR. Use the format in [ADR-FORMAT.md](./ADR-FORMAT.md).
