# windy10v10ai-firebase

[English](../README.md) | 简体中文

[![Build Status](https://github.com/windy10v10ai/firebase/actions/workflows/ci.yml/badge.svg)](https://github.com/windy10v10ai/firebase/actions/workflows/ci.yml)
[![Deploy Firebase](https://github.com/windy10v10ai/firebase/actions/workflows/deploy_firebase.yml/badge.svg?branch=main)](https://github.com/windy10v10ai/firebase/actions/workflows/deploy_firebase.yml)
[![License: GPL v3](https://img.shields.io/badge/license-GPLv3-blue.svg)](../LICENSE)
[![GitHub contributors](https://img.shields.io/github/contributors/windy10v10ai/firebase.svg)](https://github.com/windy10v10ai/firebase/graphs/contributors)
[![GitHub stars](https://img.shields.io/github/stars/windy10v10ai/firebase.svg)](https://github.com/windy10v10ai/firebase/stargazers)

这里是 [Windy10v10AI](https://github.com/windy10v10ai/game)（10v10 打电脑的 Dota 2 自定义地图）的云端仓库，包含后端 API（`api/`）、官网（`web/`）、启动器（`launcher/`）和 BigQuery 表定义（`bigquery/`）。官网地址：[windy10v10ai.com](https://windy10v10ai.com)。

## 整体架构

![Windy10v10AI 整体架构](https://raw.githubusercontent.com/windy10v10ai/game/develop/docs/images/architecture-zh.svg)

模块架构细节见 [API 架构](api/README.md)和[网站架构](web/README.md)。

## 目录说明

| 目录 | 放什么 | 技术栈 | 去哪看细节 |
|---|---|---|---|
| `api/` | 后端 API（玩家数据、积分、会员、每日任务、排行榜、启动器房间），部署为 Firebase Cloud Functions | NestJS、TypeScript、Firebase Cloud Functions、Firestore、Firebase Hosting | [docs/api/README.md](api/README.md)、[api/CLAUDE.md](../api/CLAUDE.md) |
| `web/` | 官网（[windy10v10ai.com](https://windy10v10ai.com)），提供个人主页、属性加点、英雄觉醒、百科、会员和启动器下载 | Next.js、React、Tailwind CSS、Firebase App Hosting | [docs/web/README.md](web/README.md)、[web/CLAUDE.md](../web/CLAUDE.md) |
| `launcher/` | Windows 和 Mac 本机专用服启动器与联机房间 | C# WinForms（Windows）、AppKit 加共用 C# 核心（Mac） | [launcher/README.md](../launcher/README.md)、[launcher/macos/README.md](../launcher/macos/README.md) |
| `bigquery/` | 对局数据分析用的 BigQuery 数据集、表、视图与查询定义 | SQL、`bq` 命令行脚本 | [bigquery/create-tables.sh](../bigquery/create-tables.sh) |
| `docs/` | 架构文档、设计文档与维护手册 | Markdown | [docs/api/README.md](api/README.md)、[docs/web/README.md](web/README.md)、[docs/maintenance.md](maintenance.md) |

## 想改什么去哪个仓库

技能、物品、电脑 AI、游戏内界面和文案在 [game](https://github.com/windy10v10ai/game)，二次元版在 [anime](https://github.com/windy10v10ai/anime)。其余都在本仓库，按上面的目录查找。

### 这几类改动要两个仓库一起改

- 对局结算上报的字段：两边各有一份定义，靠人工对齐，后端先上线。
- 游戏内新增的后端接口：除了接口本身，还要加一条代发路由。
- 新增或改动技能、物品、觉醒：官网百科要在 `web/` 里跑 `npm run game:sync` 同步，两个仓库要放在同一个文件夹下，game 仓库的文件夹名为 `game` 或 `windy10v10ai`。它还需要 game 仓库里解压好的 Dota 2 原版文件，所以通常由维护者在 game 的改动合并后运行。
- 启动器读取的游戏日志和房间状态：两边约定了格式。

## 搭建开发环境

只需要完成要改的那部分：[官网](#只改官网页面)、[API](#改-api本地模拟器)或[启动器](#启动器)。

### 获取代码

先在 GitHub 上 Fork 本仓库，再克隆到本地：

```bash
git clone https://github.com/<your-username>/firebase.git
cd firebase
```

### 环境要求

- **Node.js**：版本见 [`.nvmrc`](../.nvmrc)，推荐用 [nvm](https://github.com/nvm-sh/nvm?tab=readme-ov-file#installing-and-updating)（Linux / macOS）或 [nvm-windows](https://github.com/coreybutler/nvm-windows/releases)（Windows）安装。
- **Java**：Java 25（与 [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) 一致），仅运行 Firebase 模拟器或 API e2e 测试时需要。
- **Firebase CLI**：`npm install -g firebase-tools`，仅运行 Firebase 模拟器或 API e2e 测试时需要。

```bash
# Linux / macOS（nvm-sh 自动读取 .nvmrc）
nvm install
nvm use
nvm alias default $(cat .nvmrc)
```

```powershell
# Windows（nvm-windows 需要显式传入版本号）
nvm install $(Get-Content .nvmrc)
nvm use $(Get-Content .nvmrc)
```

### 只改官网页面

只改官网页面或文案时，不需要装 Java、Firebase 模拟器或启动后端，在 `web/` 里装完依赖就能看静态页面（如 `/launch`、`/wiki/abilities`）：

```bash
cd web
npm install
npm run dev
```

打开 `http://localhost:3000/`（例如 `http://localhost:3000/launch`）。需要登录或玩家数据的页面，还要按[下面的步骤](#改-api本地模拟器)启动模拟器和 API。

### 改 API（本地模拟器）

用本地模拟器和空数据库起步，不需要 Firebase 项目权限或生产备份。

先在仓库根目录安装依赖（`postinstall` 会顺带安装 `api/` 和 `web/` 的依赖）：

```bash
npm install
```

再开两个终端分别启动模拟器和 API：

```bash
# 终端 1：以空数据库启动 Firestore 和 Auth 模拟器
firebase emulators:start --only firestore,auth --project windy10v10ai
```

```bash
# 终端 2：启动 NestJS API（自动连接本地 8080 和 9099 模拟器）
cd api
npm run start
```

打开 `http://localhost:3001/api-doc` 确认接口已启动。如果要同时跑官网并连接本地 API，再开一个终端进入 `web/` 运行 `npm run dev`（`web/.env.development` 已默认指向 `http://localhost:3001`）。

也可以在仓库根目录执行 `npm run start`，一次启动模拟器、API 和官网。它会读取 `firestore-backup/` 里的数据，所以要先建一个同名的空文件夹，就会以空数据库启动。

## 启动器

启动器用于在本机开启 Dota 2 专用服以及好友联机，详见 [launcher/README.md](../launcher/README.md)（Mac 版见 [launcher/macos/README.md](../launcher/macos/README.md)）。Windows 上在仓库根目录编译和测试：

```bat
launcher\build.cmd
launcher\test.cmd
```

## 本地端点

| 服务 | 地址 |
|---|---|
| Next.js 官网 | `http://localhost:3000/` |
| NestJS API（本地开发调试） | `http://localhost:3001/api/` |
| OpenAPI 文档（Swagger） | `http://localhost:3001/api-doc` |
| Firebase 模拟器界面 | `http://localhost:4000/` |
| Firestore 模拟器 | `localhost:8080` |
| Firebase Auth 模拟器 | `localhost:9099` |
| Firebase Hosting 模拟器（全套模拟器启动时） | `http://localhost:5000/api/` |
| Functions 模拟器（不直接调用） | `http://localhost:5001/windy10v10ai/asia-northeast1/client/api/` |

## 测试与排障

### 测试与 REPL

以下命令都在仓库根目录单独运行。运行 API e2e 测试前，先停掉正在运行的 Firebase 模拟器。

```bash
# API REPL
npm --prefix api run start -- --entryFile repl

# API 单元测试（无需模拟器）
npm --prefix api test

# API e2e 测试（会自己启动模拟器）
npm --prefix api run test:e2e

# 官网单元测试
npm --prefix web test
```

### 端口被占用

调试或跑 e2e 报端口被占用（如 `8080`、`3001`、`3000`）时，先按端口查出对应的 PID，再只结束那一个进程：

```powershell
# Windows（PowerShell）
Get-NetTCPConnection -LocalPort 8080 -State Listen | Select-Object OwningProcess
Stop-Process -Id <PID>
```

```bash
# macOS / Linux
lsof -i :8080
kill <PID>
```

Windows 上如果端口没有进程监听却仍报占用，可以在管理员终端里重启 `winnat`：

```bat
net stop winnat
net start winnat
```

## AI 代理技能

给 AI 编程代理用的任务指令放在 [`.claude/skills`](../.claude/skills)。Claude Code 直接读取它，读取 `.agents/skills` 的工具（如 Codex）在每个工作区跑一次 `npm run skills:link` 建立本地链接即可（不进 git）。修改技能后运行 `npm run skills:check` 校验格式。

## 维护与部署（仅维护者）

见 [docs/maintenance.md](maintenance.md)（英文），本地开发用不到。

## 参与贡献

贡献规则、适合第一次做的改动和提交前检查见[贡献指南](../.github/CONTRIBUTING_ZH.md)。

## 许可证

本项目采用 **GNU GPL v3** 协议（见 [`LICENSE`](../LICENSE)），并附带 Steam/创意工坊分发例外，相关说明及此前 MIT 版本的处理见 [`LICENSE.EXCEPTIONS.md`](../LICENSE.EXCEPTIONS.md)。

<br>

![](https://api.moedog.org/count/@windybirth.readme)
