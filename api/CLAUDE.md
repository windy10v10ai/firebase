# api/ 规约

NestJS 后端 API，同时是 Firebase Functions 的源代码。全仓库通用约定见根目录 [CLAUDE.md](../.claude/CLAUDE.md)。

## 本地开发

1. **Firestore emulator**（必须先启动）：`firebase emulators:start --only firestore --project windy10v10ai`
2. **API**（依赖 `FIRESTORE_EMULATOR_HOST=localhost:8080`）：`cd api && npm run start` 或 `npm run start:debug`

## 校验

- **Unit**：`cd api && npm run test`（无需 emulator）
- **E2E**：`cd api && npm run test:e2e`（自带 `firebase emulators:exec`，跑前要确认 8080 没被占用）
- **Lint**：`cd api && npm run lint`

**Jest 只通过 npm 脚本跑**，单跑某个文件用 `npm run test -- <路径>`，不要直接 `npx jest`。NestJS 12 只发布 ESM，Jest 要带 `NODE_OPTIONS=--experimental-vm-modules` 才能加载，脚本里已经带上；直接调 Jest 会让每个套件都报 `Must use import to load ES Module`。编译产物是 CommonJS，靠 Node 原生的 `require(esm)` 加载 NestJS，所以函数运行时的 Node 版本不能低于原生支持 `require(esm)` 的版本（见 `api/package.json` 的 `engines`）。

**改了价格、上限这类业务常量，两套都要跑。** `npm run test` 不包含 e2e，单测全绿不代表 e2e 也绿——e2e 里的种子玩家常按旧数值给积分，改价后会因为「积分不够」而失败，而这只有跑 e2e 才看得见。

## 测试

每条测试都会在每个 PR 的 CI 里重跑，按接口的重要程度给预算：碰积分、会员、支付、扣费的链路覆盖边界与失败路径；只读展示类接口一条主流程即可；能用 unit 覆盖的不写 e2e。造测试数据优先调 API，不手写 Firestore 文档，每个 e2e 文件用自己的一段 steamId。有 Firestore 持久化副作用的 bug，先写 e2e 复现，再修复，再验证测试通过。细则与造数据的命令见 [.claude/references/api-testing.md](../.claude/references/api-testing.md)。

## 常见坑

- `firestore-backup/` 不在仓库里，是从 GCP `gcloud storage` 拉的；没有它时不要带 `--import` 启动 emulator
- API 通过 `FIRESTORE_EMULATOR_HOST` 连本地 emulator；忘记设这个变量会去连生产 Firestore 然后失败（无凭证）
- Firestore emulator 需要 Java JRE
- E2E 自管 emulator 生命周期；跑之前先杀掉占用 8080 的进程
- **管理接口只能进 `AppModule`，不能进 `ClientAppModule`**（[app.module.ts](src/app.module.ts)）：公开的 `client` 函数只装后者，`app.module.spec.ts` 守着这条。新的业务模块放进 `ClientAppModule` 的 imports
- **E2E 每个 jest worker 用一个独立的 Firestore project**（[setup-worker-project.ts](test/util/setup-worker-project.ts) 按 `JEST_WORKER_ID` 设 `E2E_FIRESTORE_PROJECT_ID`，[app.module.ts](src/app.module.ts) 读它）：并行的套件共用一个模拟器实例，不隔离的话全库级写操作（`POST /api/admin/player-property/reset` 就是一个）会删掉别的套件正在用的文档，套件之间撞 steamId 也会互相覆盖，症状是单跑必过、跑全量时随机挂。Auth 不跟着隔离，模拟器只按启动时的 project 签发 ID Token
- **网站要调的接口必须显式挂 `@AllowWeb()`**（[auth.guard.ts](src/util/auth/auth.guard.ts)），否则网站带 `Authorization: Bearer` 的请求一律 401。架构见 [docs/web/README.md](../docs/web/README.md)「鉴权设计」
- **不挂装饰器的接口谁都调不了**，一律 401。每个装饰器放行一种来源，可以叠加：`@AllowLocal()` 是本地主机 key，`@AllowLauncher()` 是启动器 key，`@AllowWeb()` 是网页登录。同一条路由可能放行多种来源，要按来源区分行为或统计，用 `@CurrentServerType()` 取 guard 算出来的来源，不要靠路由挂了什么装饰器去推
- **裸 `/api` 在线上到不了**：Hosting rewrite 是 `^/api/.*`，不匹配，实测 404。要探活用公开端点 `GET /api/hello`
- **functions emulator 会伪造 CORS 头**：它给所有请求套了一层 `cors({ origin: true })`，预检由它直接答、任何 `Origin` 都放行。经 `localhost:5000` 的链路只能验通路，验不了白名单——白名单以 e2e（直连 Nest）和线上为准
- 改了 CORS、鉴权、响应格式这类会影响网站页面行为的东西，最终验证要在浏览器里实际操作页面，做法见 [web/CLAUDE.md](../web/CLAUDE.md) 的「浏览器验证」
- **网站域名的 `/api` 转发驮着支付宝回调**：`ALIPAY_NOTIFY_URL` 指向 `windy10v10ai.com`，请求经 `web/next.config.ts` 的 rewrite 进函数。改那条 rewrite 的目的地要连收款一起验，入口清单见 [docs/api/README.md](../docs/api/README.md) 的「对外入口」

## 新增路由与模块

新增代理路由、给访客开放只读路由（`@AllowViewOthers()`）、调用方带不了请求头（`@AllowQueryKey()`）、接入分段计时（`timeStep`）、新建子模块、改 `api/index.ts` 的函数定义前，读 [.claude/references/api-recipes.md](../.claude/references/api-recipes.md)。

## 接口入参

- **请求体用类声明，每个字段写 class-validator 规则**。TypeScript 类型运行时不拦截，数值要写范围。[body-validation.spec.ts](src/body-validation.spec.ts) 会检查完全没写规则的请求体
- **玩家 ID 只用路径里经守卫核对过的 `steamId`**，不从请求体取。把请求体传给 service 时逐个写字段，不用 `...dto` 展开
- **价格、抽选结果、资格由后端决定**，不采用浏览器上传的结果
- **第三方登录与支付的回调，核对的和使用的必须是同一份内容**：先按规定的参数解析一次，再用解析结果去核对和读取

## 命名与文件名

通用命名规则见根目录 [CLAUDE.md](../.claude/CLAUDE.md) 的「命名规范」。本目录额外遵守：

- DTO 类后缀 `Dto`，entity 类无后缀（参考 `Player`、`Member`）
- 按职责加文件后缀：`*.controller.ts` / `*.service.ts` / `*.module.ts` / `*.entity.ts` / `*.dto.ts`
- 测试：`*.spec.ts`（unit）、`*.e2e-spec.ts`（e2e）

## Firestore 操作规范

### 删除字段

`undefined` 赋值**不会**删除 Firestore 字段，字段会保留旧值。需要删除字段时必须用 `FieldValue.delete()`：

```ts
import { FieldValue } from 'firebase-admin/firestore';

// ✅ 正确：真正删除字段
preset[dto.map] = FieldValue.delete() as any;

// ❌ 错误：字段不会被删除
preset[dto.map] = undefined;
```

### 并发与一致性

结算的所有入口必须共用账户冷却与每日额度。BigQuery 正常结算明细和审计保留客户端原始积分，GA4 与每日任务获得积分使用服务端实际发放结果；不要通过修改原始请求 DTO 来统一统计口径。架构见 [docs/api/README.md](../docs/api/README.md) 的「游戏结算与本地主机来源的限额」。

结算冷却是例外，必须在事务里占位（`claimCooldown`），否则客户端并发重发会让同一局重复到账。

其余玩法数据（战绩、积分累加、每日任务进度）**用读-改-写即可，不要上事务**。一个玩家同一时刻只在一局游戏里，结算、加分、任务进度天然顺序发生；并发覆盖要两条请求卡在同一个瞬间才会出现，真出现了丢一条记录也不影响玩家继续玩。为此多一次读、多一层重试不划算。

涉及金钱的路径不适用这条：支付回调、订单激活、会员积分消耗要挡住重复投递与重放。支付回调按订单状态幂等：订单已成功直接回成功，否则验签、校验金额后发放，最后把订单改成成功；不为同一订单的并发回调加事务或锁，发放出错就让接口报错，交给第三方重试。

理由见 [docs/api/README.md](../docs/api/README.md) 的「一致性」。
