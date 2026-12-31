# Repository conventions for Claude

本仓库为 Firebase + Cloud Functions（NestJS API） + Next.js Web 的 monorepo，DOTA2 自定义游戏后端。完整启动命令见 `README.md`。

本文只写全仓库通用的约定，分四组：输出规范、仓库结构、代码规范、交付流程。各子目录的启动方式、校验命令、专属规约写在自己的 `CLAUDE.md` 里，改哪个目录看哪一份。只在某类任务里用到的细则放在 [references/](references/) 和各 skill 里，对应位置有指针。

---

## 输出规范

### 语言

| 场景 | 语言 |
|---|---|
| 对话回复、review 报告、说明文档 | 中文 |
| 代码注释 | 中文，写法见「注释规约」 |
| PR 正文 | 中文，写法见「回复风格」 |
| 提交信息、PR 标题 | 英文 |
| issue 标题与正文 | 随用户习惯，不锁定 |
| 代码标识符（类名、函数名、变量名） | 英文 |
| 技术术语、API 名称、类名等的引用 | 原样，不翻译 |

### 回复风格

对话的讲述顺序与通用风格见用户全局约定，本项目另有：

- **干活过程不播报**。不解说步骤，不逐条汇报工具调用，不写「接下来我要…」「现在我来…」
- **少提代码名字**。函数名、变量名先用中文说清它是干什么的，代码名只作为补充。路径和命令除外

约束的是**写给用户看的内容**：对话回复、review 报告、总结与说明文档、PR 正文。

**例外**：CLAUDE.md / AGENTS.md 这类规则文档的首要读者是模型，**准确优先于通俗**，该写全的字段名、API 名、路径要写全，不为了好懂而模糊化。

### 用语

写面向玩家的文案（网站、启动器、游戏内）、设计文档里涉及这些词时，先读 [references/terminology.md](references/terminology.md)：勇士积分、会员积分与启动方式的统一说法，以及对应的 API 字段。代码和数据库字段保留历史上的 `season`，两边不一致是有意的。

### 注释规约

注释只写**为什么这样做**，不复述代码，不叙述改动过程，不搬进讨论中的具体场景。写或改任何注释前读 [references/comment-style.md](references/comment-style.md)，含写完自查的词表。

---

## 仓库结构

### 目录

| 目录 | 说明 | 专属规约 |
|---|---|---|
| `api/` | NestJS 后端 API，同时是 Firebase Functions 的源代码 | [api/CLAUDE.md](../api/CLAUDE.md) |
| `web/` | Next.js 前端 | [web/CLAUDE.md](../web/CLAUDE.md) |
| `launcher/` | 本机专用服启动器（C# WinForms 单文件 exe）。不得修改 Dota 2 原有文件；版本号与发版规则见专属规约，代码 PR 与发版 PR 分开 | [launcher/CLAUDE.md](../launcher/CLAUDE.md) |

### 文档目录

三类文档分开存放，覆盖 brainstorming / writing-plans 等 skill 自带的默认路径。

写或改 `docs/` 下的文档、向用户承诺「会写进哪份文档」之前，加载 [design-docs](skills/design-docs/SKILL.md) 技能，按它判断内容该进哪一类。批次完成后怎么瘦身、长期决定怎么同步也在那里。

用户纠正做法、补充新约定，或发现 `CLAUDE.md` / `SKILL.md` 与代码不符时，加载 [doc-update](skills/doc-update/SKILL.md) 技能沉淀，作为完成改动的一部分；新建或改写 skill 时同样按它写。

| 类型 | 路径 | 进 git |
|---|---|---|
| 框架性文档（某模块长期有效的架构、鉴权、技术选型、视觉等规范） | `docs/<模块>/README.md`，如 `docs/web/README.md`；专题内容多时另建 `docs/<模块>/<专题>.md`，如 `docs/web/design-system.md` | 是 |
| 设计文档（brainstorming 产出的 spec，某次批次/功能的具体设计） | `docs/design/<主题>/<阶段>.md` | 是 |
| 实施计划（writing-plans 产出的 plan） | `docs/superpowers/plans/YYYY-MM-DD-<名字>.md` | 否，`.gitignore` 已覆盖 `docs/superpowers/` |

- `<主题>`：kebab-case，一个长期方向一个目录，如 `local-host`、`web`、`player-stats-recent`
- `<阶段>`：该主题下的阶段或子步骤，如 `phase-1-backend.md`

判断一句话放哪：违反它是「这次改动做错了」，进对应目录的 `CLAUDE.md`；是「系统的结构变了」，进框架性文档。`CLAUDE.md` 只写规约本身并链接回框架性文档里的理由，不在两边各写一份。

### 本地开发

三个服务一起启：根目录 `npm run start`（`firestore-backup/` 目录必须存在，没有备份时建一个空目录，会以空 DB 启动）。

| 服务 | 端口 | 单独启动 |
|---|---|---|
| Firestore emulator | 8080（UI 4000） | [api/CLAUDE.md](../api/CLAUDE.md) |
| NestJS API | 3001（Swagger `/api-doc`） | [api/CLAUDE.md](../api/CLAUDE.md) |
| Next.js web | 3000 | [web/CLAUDE.md](../web/CLAUDE.md) |

### 排查 bug 与部署监测

排查线上偶发故障、本地跑不通、登录链路异常、接口变慢之前，加载 [debug-evidence](skills/debug-evidence/SKILL.md) 技能：生产日志怎么查、日志字段长什么样、哪些位置本来就没有日志。API 部署后盯线上有没有引入新问题时，加载 [deploy-monitor](skills/deploy-monitor/SKILL.md) 技能。

### 界面设计

对网站或启动器的界面做设计点评、技术检查、打磨或改版时，加载 [impeccable](skills/impeccable/SKILL.md) 技能。视觉规范以 [docs/web/design-system.md](../docs/web/design-system.md) 为准。

---

## 代码规范

### 设计原则

- 遵循 KISS、DRY、YAGNI：优先选择直接、易读且满足当前需求的实现，避免为低概率场景引入不必要的抽象、复杂性或基础设施。
- 仅在确有复用价值时提取公共逻辑；不要为了假设的未来需求提前设计。
- **改动范围保持最小**：用最简单的机制满足当前需求，不顺手重构、不扩大 diff。
- 「最小」指的是复杂度，不是字符数。为省几个字段而让多处代码必须遵守同一条隐式约定，是把复杂度从数据挪到了逻辑里，不算简化。
- **严谨程度按数据性质分级**：涉及金钱的路径（支付、订单、退款）要挡住重复投递与重放，部分失败靠第三方重试恢复；玩法数据（战绩、积分、任务进度）按 MVP 来，不为极低概率的竞态加事务、加锁、加补偿。具体做法见 [api/CLAUDE.md](../api/CLAUDE.md) 的「并发与一致性」。
- **游戏与后端的兼容只管发版窗口**：后端先上线、玩家陆续更新的几个小时内新旧客户端都要能用，不做长期的老版本兼容。

### 命名规范

- 局部变量、函数、方法、字段：`camelCase`
- 类、接口、类型、enum：`PascalCase`
- enum 成员：业务上下文决定，多数项目用 `PascalCase` 或 `SCREAMING_SNAKE_CASE`，本仓库以 `PascalCase` 为主（参考 `MemberLevel.NORMAL` 这种已有 `SCREAMING_SNAKE` 的特例除外）
- 文件名：`kebab-case`

NestJS 专属的后缀与目录约定（`*.controller.ts`、DTO、entity 等）见 [api/CLAUDE.md](../api/CLAUDE.md)。

### 常量（无状态、编译期确定的字面量）

**首选**：模块级 `const`，`SCREAMING_SNAKE_CASE`。

```ts
// ✅ 推荐：模块级常量
const ALIPAY_TRADE_SUCCESS = 'TRADE_SUCCESS';
const RESET_PROPERTY_MEMBER_POINT_COST = 1000;

@Injectable()
export class FooService { ... }
```

**避免**：把无状态常量作为 `private readonly` 实例字段。它们与实例无关，不应进入构造函数闭包。

```ts
// ❌ 避免
@Injectable()
export class FooService {
  private readonly resetPlayerPropertyMemberPoint = 1000; // 应改为模块级 const
}
```

**例外**：仅当常量需要从 DI/config 注入、或与类紧耦合（如 `static PROPERTY_NAME_LIST` 这种"类的元数据"）时，可以是 `static readonly` / `private static readonly`。

---

## 交付流程

### 设计完成后直接实现

设计方案拍板后，如果实现改动小到能装进同一个 PR，就接着实现，动手前按下文确认一次。文档与实现进同一个 PR，按「PR 正文」的格式写，设计结论落在「概要」，代码改动落在「改动说明」。

spec 经用户确认后不写详细实施计划，brainstorming 结束后不调用 writing-plans；superpowers 技能的流程与本节冲突时以本节为准。实现时的任务拆分用 TaskCreate 或自己记，不产出给用户 review 的计划文档。

改代码前先用一条消息向用户确认需要用户拍板的几项，确认后再动手：

- 工作位置：当前 checkout 有没有其他未提交改动或进行中的分支，在 worktree 改还是在主 checkout 改（判定见 [references/git-workflow.md](references/git-workflow.md)）
- PR 拆分与上线顺序：api / web 与 game 仓库（`../windy10v10ai`）各开什么 PR、谁先部署，后上线的一方先上时会不会出错
- 浏览器验证：页面行为有变时要不要跑 `web-browser-verify`、PR 要不要截图
- 分工：哪些部分值得派子代理，哪些留在主会话
- 留给用户确认的事项：列出来，写进 PR 的测试清单

只有这几种情况才拆成两个 PR：

- **设计还没定**：仍在给方案、等拍板，这一轮就只有文档
- **实现跨多个批次或多个目录**，一个 PR 的正文说不清
- **改动大到 review 不过来**，或者需要分阶段上线

判断不了时按这条定：PR 正文的「改动说明」能不能用一两段话讲清楚。讲不清就拆。拆开时，设计文档的 PR 先合，实现 PR 堆在它上面，并在「概要」里写明依赖关系。

用户明确只要设计时（「先给出几套方案」「写设计」这类），按用户说的做，不接着实现。

### 分支命名

实现 GitHub issue 时，从 `develop` 切新分支：

```
feature/<issue-id>-<short-kebab-summary>
```

- `<issue-id>`：GitHub issue 编号（纯数字，不带 `#`）
- `<short-kebab-summary>`：3–6 个英文小写单词，`-` 连接，描述本次改动核心
- 例：issue #858「Alipay Step 2: 模块骨架 + 创建二维码接口」→ `feature/858-alipay-module-skeleton`

非 issue 驱动的改动可使用 `fix/...`、`chore/...`、`docs/...` 前缀，命名规则同上。

不在 `develop` 分支上直接修改或 commit 任何文件，包括设计文档、实施计划这类 skill 产出：一旦确定要写文件（即使只是 `docs/design/` 下的草稿），先切好分支再开始改动。切分支前的检查、worktree 的用法、只提交自己负责的文件、小改动搭车、合并后清理见 [references/git-workflow.md](references/git-workflow.md)。

### 推送到 develop

不直接在本地把 feature 分支合并进 `develop`，统一走 PR：

1. 实现完成后先跑完整校验，全部通过才能推送。改了哪个目录跑哪一套，命令见 [api/CLAUDE.md](../api/CLAUDE.md)、[web/CLAUDE.md](../web/CLAUDE.md) 与 [launcher/CLAUDE.md](../launcher/CLAUDE.md) 的「校验」一节
2. 对照「注释规约」检查 `git diff develop...` 里新增和改动的注释：有没有写进具体场景、复述代码流程、把推测写成事实
3. 加载 design-docs 技能检查文档：本次改动带来的长期有效决定已写进 `docs/<模块>/README.md`；涉及的批次设计文档如已完成，已按技能瘦身
4. `git push -u origin <branch-name>`
5. `gh pr create`，base 为 `develop`，不需要审批的小改动也走这个流程。正文写法见下一节
6. 没有明确要求时不在本地 `merge`，也不 `push --force` 到 `develop`
7. 没有自动建 PR 的 workflow，push 之后要显式执行第 5 步

### 处理 PR 评论

用户或其他人在 PR 上留的评论（`pulls/<N>/comments`）：

- **逐条判断，不照单全收**：合理的直接改，重跑校验后推送，在该评论下回复改了什么并附提交号；不合理的回复理由，不改
- 评论暴露出规约写得不清楚时，在同一个 PR 里把规约补上

### PR 正文

标题用英文，正文用中文，写法遵循「回复风格」。

按下列顺序分段，每段一个 `##` 标题。概要、改动说明、测试清单三段必需，界面变化与后续事项按需添加。每段的内部结构自行判断，小改动每段一两句即可。

| 段落 | 必需 | 内容 |
|---|---|---|
| 概要 | 是 | 这个 PR 做什么、对应哪个 issue（写法见下）。堆叠在其他 PR 上时说明依赖关系 |
| 改动说明 | 是 | 写这个 PR 做了什么、为什么，不写怎么写的。涉及用户能感知的变化时分两部分：先「用户功能」——用户看到什么变化，不提代码和文件名；再「技术实现」——只写关键决定和它的理由。**两部分各控制在三五句以内**，讲不完说明该拆 PR。纯技术改动（网站不可见）不分部分，只写技术实现。涉及行为或性能差异时给实测数字 |
| 界面变化 | 改动碰到网站页面时 | 改动后的截图，默认不放改动前，要对比时才放前后两份。**有没有差异都要放图**，测量数据只作补充不能代替截图。做法见 [截图规约](skills/web-browser-verify/references/screenshots.md) |
| 测试清单 | 是 | 勾选已执行的校验命令，并写明浏览器 / e2e 实测的操作与观察结果 |
| 后续事项 | 有遗留动作时 | 发布后需要复验的项、依赖的配置变更、计划中的后续 PR |

**关联 issue 用 GitHub 的关闭关键字。** PR 做完了 issue 要求的全部事项，概要里单独一行写 `Fixes #<编号>`，一个 issue 一行；GitHub 会把 PR 挂到 issue 上，合并进默认分支 `develop` 时自动关闭 issue。只做了一部分的写 `Part of #<编号>`，不用关闭关键字，免得合并时把还没做完的 issue 关掉。跨仓库的 issue 写全 `Fixes windy10v10ai/<仓库>#<编号>`。

**改动说明只写「不看 diff 就不知道」的东西。** 改了哪些文件、哪个类名、哪个取值，diff 里一眼可见，不写；取舍过程写在设计文档里，正文给一条链接而不是复述一遍。

测试清单两条要求：

- 只勾实际执行过的项。未执行的标注「不适用」并说明原因
- 注明验证覆盖的范围与未覆盖的部分。HTTP 状态码不代表业务结果，业务结果单独说明

**PR 做完（验收与验证都完成，含截图）就直接开正式，没做完的才开草稿**，正文写明没做完什么；草稿一做完就转正式。审出要大改时 `gh pr ready <编号> --undo` 退回草稿，改完再转正式。

### 合并方式

用户给出合并指令时直接执行，不用再确认一次；没有指令则不主动合并。例外：按 `issue-impl` 做的 issue 合并条件全过时直接合入 `develop`，见 [agent-issue.md](references/agent-issue.md)「合入 develop」；`game-sync` 的同步 PR 验证通过后直接合入 `develop`，见该 skill 第 9 步。按 PR 的去向选方式，不用 `gh pr merge` 的交互式选择：

| PR | 方式 | 命令 |
|---|---|---|
| `feature` / `fix` / `chore` / `docs` → `develop` | squash | `gh pr merge <编号> --squash` |
| `develop` → `main`（Release PR） | merge commit | 不手动合并，见下 |

feature 分支的中间提交对 `develop` 的历史没有价值，压成一条。`develop` → `main` 是两条长期分支对齐，保留每条提交，`main` 的历史才与 `develop` 一一对应。

「Create Release PR」工作流在每次推送 `develop` 时自动创建 Release PR。**Release PR 由用户审批上线，Claude 不审批、不合并。**

**上线只有这一条路**：Release PR 合入 `main` 后由 `deploy_firebase.yml` 自动部署。不在本机或 feature 分支上跑 `firebase deploy`，用户授权了部署也一样：从别的分支部署会让线上缺掉 `develop` 已合入的改动，游戏依赖的接口可能消失，线上版本也对不上任何一次 Release。

**合入 `develop` 不等于发布**。依赖 game 仓库未发布改动的 PR 照常合入 `develop`，在 Release PR 的 `## Checklist` 写一条「game 版本发布后再审批」。game 由用户在 Dota 2 里手动发布到 Steam，game 仓库的 Release PR 只做版本管理，它合没合并看不出是否已发布，查法见 game 仓库 `.claude/references/release-version.md`。

仓库设置里 rebase 已关闭，不是可选项。

CI 还没跑完时加 `--auto`，让 GitHub 在检查通过后自己合，不用 `--admin` 绕过分支保护。分支保护要求检查通过，此时直接 `gh pr merge` 会被拒绝并提示 `the base branch policy prohibits the merge`，那是还有检查在跑，不是权限不够。

PR 合并后立刻清理该分支，做法与注意事项见 [references/git-workflow.md](references/git-workflow.md)「合并后清理」。

### 什么时候派子代理

输出长或要等的活值得派子代理，主对话只收结论：推送前的完整校验（lint、format、tsc、单测、build）、e2e、日志统计；浏览器验证与 PR 截图（要判断排版，交接见 `web-browser-verify`）；方案已定、跨 3 个以上文件的照方案改动；读日志判断现象。几行输出就结束的命令、单文件小改、设计取舍、需要用户确认的步骤留在主对话，派子代理的冷启动成本更高。

子代理不继承上下文，提示里写全命令、判定标准和要带回的数字。一轮验证派一个，跑完即结束，改完要复验再派一个。主对话对着带回的截图和数字抽查核对，不只信转述。Codex 等其他工具用自己的子任务机制，没有就直接做。
