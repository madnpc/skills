# scripts

## sync-skills.mjs —— 技能上游同步

检测 `skills/` 下每个本地技能对应的**上游源文件**是否更新。只有上游版本（`upstreamDir` 的最新 commit SHA）变化时才提示，并把上游 diff 暂存好，供你（或 Claude 会话）手动做本地化改写。

脚本**不调用 AI、不自动改写 `skills/`、不自动提交**。零依赖，仅用 Node 内置能力（需 Node 18+，依赖系统 `git` 做 diff）。

唯一需要提交的产物是 `state.json`（版本记录）——里面的 commit SHA 已唯一确定那份上游内容，对照基线在 `check` 时按两个 SHA 现抓现 diff，不落库。

设计依据见 [`docs/specs/2026-06-24-skill-upstream-sync-spec.md`](../docs/specs/2026-06-24-skill-upstream-sync-spec.md)。

### 命令

```bash
# 首次引导:抓取当前上游做 baseline、记录版本 SHA（可只跑单个技能）
node scripts/sync-skills.mjs init [skill]

# 检测上游变化（默认命令）。变化的会下载最新原文，与 baseline 算 diff 暂存到 .skill-sync/diffs/
node scripts/sync-skills.mjs check [skill]

# 本地化改写完成后:把 incoming 提升为新 baseline，推进版本号
node scripts/sync-skills.mjs accept <skill>
node scripts/sync-skills.mjs accept --all

# 查看各技能当前记录的版本与待 review 状态
node scripts/sync-skills.mjs status
```

### 典型流程

1. `check` —— 看哪些技能上游变了、变了什么（`.skill-sync/diffs/<skill>.diff`）。
2. 对照 diff，把上游变更重新本地化（中文改写）写回 `skills/<skill>/`。
3. `accept <skill>` —— 锁定版本，baseline 更新到最新上游。

这套流程有配套的项目级技能 [`.claude/skills/sync-skills`](../.claude/skills/sync-skills/SKILL.md)，由协作代理代跑：check 之后逐个研判 diff 是有效更新还是噪音，报告确认后再本地化、accept。

### 文件说明

| 路径 | 是否提交 | 说明 |
| --- | --- | --- |
| `sync.config.json` | ✅ | 技能 → 上游仓库/分支/文件 的映射表 |
| `state.json` | ✅ | 版本记录（每个技能上次同步的 commit SHA + 时间），唯一需提交的产物 |
| `.skill-sync/` | ❌ gitignore | 纯临时:`incoming/`（最新原文）、`diffs/`（上游 diff）、`old/`（diff 时现抓的旧版，用完即删） |

### 环境变量

- `GITHUB_TOKEN`（可选）—— 提高 GitHub API 限流额度。未设置时脚本会自动尝试 `gh auth token`；两者都没有则匿名访问（60 次/小时，对 7 个技能足够，限流时再登录 gh 或设置 token）。

### 新增 / 调整被跟踪的技能

编辑 `sync.config.json`:每个技能配置 `repo`、`branch`、`upstreamDir`（上游目录前缀，版本以它的最新 commit 为准）、`localDir`、`files`（要跟踪的文件，相对 `upstreamDir`）。改完对新技能跑一次 `init`。

### 规划脚本回归检查

运行 `node --test scripts/tests/planning-cli.test.mjs scripts/tests/session-catchup.test.mjs`，通过脚本命令行检查认证写入和清除安全、指针锁与归档恢复、来源选择、摘录脱敏和大小限制、未勾选任务的完成判定、双语格式、隐藏示例解析、链接计划过滤、历史模式互斥、项目身份隔离及自定义 Claude 会话目录。会话测试使用合成记录和隔离的默认主目录，不读取真实历史。测试数据只在本仓库忽略的 `.skill-sync/` 下创建，并在用例结束后删除。安装 `pwsh` 时同时检查 PowerShell 版本；未安装时明确跳过相应用例。
