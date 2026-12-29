[English](CONTRIBUTING.md) | 简体中文

# 参与开发 windy10v10ai-firebase

感谢你参与开发！

技能、物品、电脑 AI、游戏内界面在 [windy10v10ai/game](https://github.com/windy10v10ai/game)，请看那边的[贡献指南](https://github.com/windy10v10ai/game/blob/develop/.github/CONTRIBUTING_ZH.md)。

## 玩家：请使用反馈页面

如果你是玩家或网站用户，想报告问题或提出建议，请到反馈页面：<https://windy10v10ai.com/feedback>。选择「报告问题」或「提出建议」，选好相关分类，用自己的话描述就行。从启动器上报还可以附带游戏日志，能更快找到原因。

不需要懂代码，也不需要 GitHub 账号。

## 贡献者：打算自己实现时才用 GitHub

GitHub 的 Issue 和 PR 用于你打算自己动手的改动，代码、文档和翻译都可以：

- **小改动**：直接提 PR，不用开 Issue。
- **较大的改动**：建议先开 [Issue](https://github.com/windy10v10ai/firebase/issues/new/choose) 说明想法，避免白做，但不是必须。部分核心功能由维护者负责，不确定能不能改时，也可以在 Issue 里问。
- **只是想法，或者不打算自己写**：请用[反馈页面](https://windy10v10ai.com/feedback)，维护者会看并决定。

## 第一个 PR 可以做什么

| 改动 | 从哪开始 | 检查 |
|---|---|---|
| 补说明 | 本仓库的 README 和 `docs/` | 预览并点一遍链接 |
| 加后端测试 | `api/src/util/date.spec.ts` 补跨年用例 | `api/` 里 `npm test` |
| 改官网文案 | `web/messages/` | `web/` 里 `npm test` |

## 提交 PR

1. 先搜索已有的 [Issue](https://github.com/windy10v10ai/firebase/issues) 和 [PR](https://github.com/windy10v10ai/firebase/pulls)，看看有没有人在做。
2. [Fork 这个项目](https://docs.github.com/zh/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/creating-a-pull-request-from-a-fork)，从最新的 `develop` 创建分支。项目成员也可以直接在本仓库创建分支。环境搭建见 [README](../docs/README_ZH.md#搭建开发环境)。
3. 完成改动，运行改动部分对应的[检查](#推送前检查)。
4. 向 `develop` 分支创建 PR，并按模板填写。

### 分支命名

- 有对应 Issue 时：`feature/{issue 编号}-{简短英文描述}`
- 没有 Issue 时：`feature/{简短英文描述}`、`fix/{简短英文描述}`、`docs/{简短英文描述}`、`chore/{简短英文描述}`

### 推送前检查

只运行改到的那部分，CI 跑的是同一批检查。

- 根目录（改到 `.claude/skills/` 或技能脚本时）：`npm run skills:check`
- `api/`（改到 `api/`、`firestore.rules` 或 `firestore.indexes.json` 时）：`npm run lint`、`npm run test`、`npm run test:e2e`
- `web/`（改到 `web/` 时）：`npm run lint`、`npm run format:check`、`npm run font:heading:check`、`npx tsc --noEmit`、`npm run test`、`npm run build`
- `launcher/`（改到 `launcher/` 时）：在根目录运行 `dotnet format whitespace launcher --folder --verify-no-changes`，Windows 上再运行 `launcher\build.cmd` 和 `launcher\test.cmd`。CI 还会构建和测试 Mac 版（见 [launcher/macos/README.md](../launcher/macos/README.md)）

### PR 里写什么

- 改了什么、为什么改。
- 完整解决某个 Issue 时写 `Fixes #{issue 编号}`，只完成一部分时写 `Part of #{issue 编号}`。
- 改了网站页面或启动器界面，请附截图。
- 测试了什么、没测什么。没勾选的项没关系，但不要把没验证的写成已通过。

### 不要提交密钥

不要提交服务账号文件（`serviceAccount*.json`）、含真实密钥的 `.env` 文件、API Key、Token、密码、Firebase 管理员凭据或玩家数据，也不要贴在 Issue 或 PR 里。发现安全问题请在 Discord 或 QQ 群私下联系维护者，不要公开提 Issue。

## 沟通

- 加入 [QQ 群](https://qm.qq.com/q/BPUhaLiec2)或 [Discord](https://discord.com/invite/MfawtDpxks)

## 感谢你的贡献

对项目有一定贡献的朋友，维护者可能会送上 10v10 会员表示感谢。不是每个 PR 都有，送不送、送多少由维护者决定。

愿意的话，可以在 PR 里留下你的 Dota 2 好友 ID（也就是 32 位 Steam ID），在游戏内个人资料的会员订阅页可以复制。

不想公开的话，也可以在 [QQ 群](https://qm.qq.com/q/BPUhaLiec2)或 [Discord](https://discord.com/invite/MfawtDpxks) 私下告诉维护者。

## 关于贡献的授权

本项目采用 **GNU GPL version 3** 协议（附带 Steam/创意工坊分发例外，详见
[`LICENSE.EXCEPTIONS.md`](../LICENSE.EXCEPTIONS.md)）。

当你提交贡献（pull request、补丁或任何代码）时，即表示你同意：

- 你的贡献以 GPLv3 协议授权给本项目及其用户；并且
- 你授予项目维护者（windy）**永久、不可撤销、非独占、全球范围、免版税的权利**，
  可将你的贡献作为本项目的一部分，重新授权为 **OSI 认可的开源许可证**。

你确认自己拥有该贡献的必要权利，或已获得提交及授权所需的许可。
本授权仅适用于你的贡献，不改变任何第三方代码的许可证或权利归属。
