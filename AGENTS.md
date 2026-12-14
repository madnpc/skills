# AGENTS.md

## 写入边界（重要）

- 只操作本仓库内的文件。
- **严禁写入、删除或同步仓库外的技能安装/分发目录**，包括但不限于 `~/.cc-switch/`、`~/.claude/skills/`、`~/.codex/skills/`。这些副本锁定，由用户自行管理与分发；即使发现它们与仓库内容不一致（滞后、多余文件），也只允许口头提示，不允许动手。
- 技能的新增与更新只落在仓库内 `skills/<name>/`；上游同步流程见 [scripts/README.md](scripts/README.md)，由项目技能 `.claude/skills/sync-skills` 驱动。

## 仓库结构速览

- `skills/` —— 上游开源技能的中文本地化版本，由 `scripts/sync.config.json` 跟踪上游、`scripts/state.json` 记录版本。
- `.claude/skills/` —— 本仓库自研的项目级技能（不跟踪上游）。
- `scripts/sync-skills.mjs` —— 上游同步脚本（check / accept / init / status）。

## 技能维护规则

新增、手工修改和上游同步均适用。仅做本地改编时保持 `scripts/state.json` 不变。

- 共用一份 `SKILL.md`，保留来源、中文输出约定和简洁的中英双语描述。前置触发条件，写明容易误触的排除场景。客户端差异放入对应配置，避免按模型版本分叉。
- 安全、授权、数据完整性、业务契约和验收条件是硬约束。调查顺序、工具选择、假设数量和记录频率按风险与证据调整。固定次数须有明确依据，例如限流或安全预算。
- 可查事实先自行核实，低风险可逆选择沿用项目惯例。关键歧义、授权缺口和用户要求的确认环节需先解决。保留访谈、评审等技能的范围边界。
- 按交付物定义可观察的完成条件。进度汇报后继续可执行的独立工作，分别说明已验证、未验证和阻塞事项。保留脱敏、计划隔离与认证、显式读取历史等保护。
- 更新时对照正文、引用文档、模板、脚本、客户端配置及 README，避免旧规则从辅助文件回流。显式入口须同时检查 Claude 的 `disable-model-invocation: true` 与 Codex 的 `policy.allow_implicit_invocation: false`。
- 修改行为时按 [跨客户端回归用例](docs/skill-regression.md) 检查相关场景，补充缺失用例。运行相关测试和 `git diff --check`，区分静态检查与客户端实测。
