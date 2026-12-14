---
name: grill-with-docs
description: "仅在显式调用时边访谈边维护术语表和必要的 ADR。Explicit design interview with glossary and ADR updates."
disable-model-invocation: true
---

# Grill With Docs

同时调用 `grilling` 和 `domain-modeling` 技能：前者按决策树压力测试计划或设计，后者在术语与决策明确时同步维护领域文档。

完整执行两个技能的规则。在这个组合中，更新领域术语表、上下文地图（包含沿用的 `CONTEXT*` 文件）和符合条件的 ADR，适用文档维护的授权；实施方案和修改产品代码仍需用户确认共识。

## 文档路径

本组合技能覆盖 `domain-modeling` 的默认文件布局：所有新建领域文档放在项目的 `docs/` 下。

- 单一上下文：`docs/GLOSSARY.md`。
- 多上下文：`docs/GLOSSARY-MAP.md` 指向 `docs/contexts/<context>/GLOSSARY.md`。
- 系统级 ADR：`docs/adr/`；上下文专属 ADR：`docs/contexts/<context>/adr/`。

已有 `CONTEXT.md`、`CONTEXT-MAP.md` 时沿用原有命名，并在上述 `docs/` 布局中复用内容和引用。

按需创建文件，不预建空目录或空文档。开始前检查已有领域文档；若旧文件在根目录或源码目录，复用其内容并迁入上述位置，同时更新上下文地图及仓库内指向旧路径的链接，避免留下两份继续维护的副本。目标路径已有文档时先核对并合并内容，不覆盖丢失信息。用户明确指定其他路径时遵从用户指定。
