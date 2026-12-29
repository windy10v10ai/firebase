[English](CONTRIBUTING.md) | 简体中文

# 参与开发 Windy10v10ai Cloud

感谢你参与开发！

技能、物品、电脑 AI、游戏内界面在 [windy10v10ai/game](https://github.com/windy10v10ai/game)，请看那边的[参与指南](https://github.com/windy10v10ai/game/blob/develop/.github/CONTRIBUTING_ZH.md)。

## 玩家：请使用反馈页面

如果你是玩家或网站用户，想报告问题或提出建议，请到反馈页面：<https://windy10v10ai.com/feedback>。选择「报告问题」或「提出建议」，选好相关分类，用自己的话描述就行。从启动器上报还可以附带游戏日志，能更快找到原因。

不需要懂代码，也不需要 GitHub 账号。

## 贡献者：打算自己实现时才用 GitHub

GitHub 的 Issue 和 PR 用于代码改动，由要写代码的人来提：

- **小改动**：直接提 PR，不用开 Issue。
- **较大的改动**：建议先开 [Issue](https://github.com/windy10v10ai/firebase/issues/new/choose) 说一下想法，免得白做，但不是必须。
- **只是想法，或者不打算自己写**：请用[反馈页面](https://windy10v10ai.com/feedback)，维护者会看并决定。

## 玩家数据和支付

涉及付款、会员、积分、玩家数据和数据迁移的改动，通常由维护者自己改。外部 PR 会严格审核，也可能不合并，动手前请先开 Issue 问一下。

## 第一个 PR 可以做什么

| 改动 | 从哪开始 | 检查 |
|---|---|---|
| 补说明 | 本仓库的 README 和 `docs/` | 预览并点一遍链接 |
| 加后端测试 | `api/src/util/date.spec.ts` 补跨年用例 | `api/` 里 `npm test` |
| 改官网文案 | `web/messages/` | `web/` 里 `npm test` |

## 感谢你的贡献

对项目有一定贡献的朋友，维护者可能会送上 10v10 会员表示感谢。不是每个 PR 都有，送不送、送多少由维护者决定。

愿意的话，可以在 PR 里留下你的 Dota2 好友 ID（也就是 32 位 Steam ID），在游戏内个人资料的会员订阅页可以复制。

不想公开的话，也可以在 [QQ 群](https://qm.qq.com/q/BPUhaLiec2)或 [Discord](https://discord.com/invite/MfawtDpxks) 私下告诉维护者。

## 提交 PR 之前

1. 先搜索[已有的 Issue](https://github.com/windy10v10ai/firebase/issues)。
2. 小改动直接提 PR。较大的改动建议先开 Issue 讨论，涉及玩家数据或支付的改动动手前请先开 Issue 问一下。
3. 在 PR 里说明改了什么、为什么改。

## 沟通

- 加入 [Discord](https://discord.com/invite/MfawtDpxks)
- 加入 [QQ 群](https://qm.qq.com/q/BPUhaLiec2)

## 提交代码

Fork 这个项目，然后[提交 PR](https://docs.github.com/zh/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/creating-a-pull-request-from-a-fork)。被邀请成为项目成员的贡献者，也可以直接在这个项目中创建分支。

从最新的 `develop` 切分支。分支命名规则：

- 有对应 Issue 时：`feature/{issue 编号}-{简短英文描述}`
- 没有 Issue 时：`feature/{简短英文描述}`、`fix/{简短英文描述}`、`docs/{简短英文描述}`、`chore/{简短英文描述}`

环境搭建和本地模拟器的用法见 [README](../docs/README_ZH.md)。

### Pull Requests

- 创建 PR，从你的分支到 `develop` 分支，并按模板填写。
- 有对应 Issue 时，用 `Fixes #{issue 编号}` 关联。
- 改了网站页面，请附截图。
- 写明测试了什么、没测什么。没勾选的项没关系，没验证却声称通过不行。
- 推送前运行你改动部分对应的检查（只跑改到的那部分），CI 跑的是同一批：
  - 根目录（改到 `.claude/skills/` 或技能脚本时）：`npm run skills:check`
  - `api/`（改到 `api/`、`firestore.rules` 或 `firestore.indexes.json` 时）：`npm run lint`、`npm run test`、`npm run test:e2e`
  - `web/`（改到 `web/` 时）：`npm run lint`、`npm run format:check`、`npm run font:heading:check`、`npx tsc --noEmit`、`npm run test`、`npm run build`
  - `launcher/`（改到 `launcher/` 时）：在根目录运行 `dotnet format whitespace launcher --folder --verify-no-changes`，Windows 上再运行 `launcher\build.cmd` 和 `launcher\test.cmd`。CI 还会构建和测试 Mac 版（见 [launcher/macos/README.md](../launcher/macos/README.md)）

### 不要提交密钥

不要提交服务账号文件（`serviceAccount*.json`）、`.env` 文件、API Key、Token、密码、Firebase 管理员凭据或玩家数据，也不要贴在 Issue 或 PR 里。发现安全问题请在 Discord 私下联系维护者，不要公开提 Issue。

## 关于贡献的授权

本项目采用 **GNU GPL version 3** 协议（附带 Steam/创意工坊分发例外，详见
[`LICENSE.EXCEPTIONS.md`](../LICENSE.EXCEPTIONS.md)）。

当你提交贡献（pull request、补丁或任何代码）时，即表示你同意：

- 你的贡献以 GPLv3 协议授权给本项目及其用户；并且
- 你授予项目维护者（windy）**永久、不可撤销、非独占、全球范围、免版税的权利**，
  可将你的贡献作为本项目的一部分，重新授权为 **OSI 认可的开源许可证**。

你确认自己拥有该贡献的必要权利，或已获得提交及授权所需的许可。
本授权仅适用于你的贡献，不改变任何第三方代码的许可证或权利归属。
