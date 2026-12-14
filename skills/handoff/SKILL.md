---
name: handoff
description: "仅在显式调用时将未完成任务交接给新会话或代理。Explicit handoff of unfinished work to a fresh session or agent."
argument-hint: "What will the next session be used for?"
disable-model-invocation: true
---

# Handoff

## 输出语言

默认使用简体中文与用户沟通，并以简体中文编写交接文档。用户明确指定其他语言或既有文档语言另有约定时，遵从该约定；代码、命令、产品名和必须保持原文的引用不强行翻译。

Write a handoff document summarising the current conversation so a fresh agent can continue the work. Use the user's chosen destination within applicable write boundaries. Otherwise use the OS temporary directory if allowed, or provide the handoff inline when no permitted destination is available.

在交接文档开头写明编写日期、时间和时区，并提醒接手代理：文档中的状态以该时刻为准，后续可能变化；执行操作前重新核实分支、PR、issue 等状态。

Record the requested outcome, work completed, checks run and their results, outstanding items, blockers and residual risks. Distinguish verified results from assumptions. Identify the next actionable step and any authorization it needs. Suggest skills only when relevant.

Do not duplicate content already captured in other artifacts (specs, plans, ADRs, issues, commits, diffs). Reference them by path or URL instead.

Redact any sensitive information, such as API keys, passwords, or personally identifiable information.

If the user passed arguments, treat them as a description of what the next session will focus on and tailor the doc accordingly.
