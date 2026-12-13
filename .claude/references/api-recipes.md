# API 新增路由与模块的做法

新增代理路由、给访客开放只读路由、接入分段计时、新建子模块、改函数入口时读本文。鉴权装饰器的基本规则（`@AllowWeb()` 等）见 [api/CLAUDE.md](../../api/CLAUDE.md)「常见坑」。

## 路由与代理

- **调用方带不了请求头时用 `@AllowQueryKey()`**（[allow-query-key.decorator.ts](../../api/src/util/auth/allow-query-key.decorator.ts)）：挂了这个装饰器的路由，`x-api-key` 请求头缺失时改读 query 的 `apiKey`；挂了但请求头存在时仍优先用请求头。`ProxyController`（[proxy.controller.ts](../../api/src/proxy/proxy.controller.ts)）是目前唯一用例——游戏内的 `DOTAHTMLPanel` 只能发不带头的 GET，且读不到非 200 状态码，所以这类路由还要配一个把所有异常转成 200 + 自定义错误格式的 `@UseFilters()` 过滤器，参考 `ProxyExceptionFilter`
- **新增代理路由按原路由推名字**：`/proxy/` 加上原路径去掉路径参数后用连字符拍平，`GET /player/:steamId/info` → `/proxy/player-info`，路径参数改走 query。规则与理由见 [docs/api/README.md](../../docs/api/README.md) 的「代理路由」
- **新增代理路由要登记进延迟看板**：在 [api-latency-dashboard.ts](../../api/scripts/monitoring/api-latency-dashboard.ts) 的 `PROXY_TO_ORIGINAL` 加一行映射并同步看板，否则它在看板上单独成线、不并入原路由
- **给访客看的只读路由挂 `@AllowViewOthers()`，写接口不挂**：公开开关由 guard 统一判断，路由里只用 `@CanViewPrivate()` 决定要不要裁掉只给本人的字段。规则见 [docs/api/README.md](../../docs/api/README.md) 的「路由与认证」

## 函数入口

- **改了 `api/index.ts` 的函数定义，推送前先 `npm run build && node -e "require('./dist/index.js')"` 加载一遍**：`onSchedule` 等函数的选项（如 `timeoutSeconds`）由 `firebase-functions` 在模块加载时校验，不合法就抛异常，部署报 `Functions codebase could not be analyzed successfully`。lint、单测、e2e 都不加载这个入口文件，全绿也拦不住。定时函数的 `timeoutSeconds` 上限按事件函数算，是 540，不是 firebase-tools 源码里写的 1800

## 分段计时

要看某个接口内部哪一步慢，用 `timeStep(name, fn)`（[request-timing.ts](../../api/src/util/request-timing.ts)）包它的一级步骤，不接 OTel、不自己写计时日志。理由与查法见 [docs/api/README.md](../../docs/api/README.md) 的「延迟监控」。

- **只包一级步骤**，逐玩家的 `Promise.all` 整组包一次，不要包进循环里：日志按名字聚合，同名步骤重复出现就分不清是哪一次
- **步骤名跨接口复用**：做同一件事的步骤在不同路由下用同一个名字（如三条结算路径都叫 `recordGameEnd`），路由已经在日志里区分
- **新步骤名、新接入的路由要登记进看板**：在 [api-latency-dashboard.ts](../../api/scripts/monitoring/api-latency-dashboard.ts) 的 `STEP_LABELS`、`TIMED_ROUTE_LABELS` 加一行并同步看板，否则步骤图上显示的是代码名

## 模块化模式（player 子模块为例）

新增独立子功能时遵循以下模式：

1. `entities/foo.entity.ts` — Firestore `@Collection()` + 字段定义
2. `dto/update-foo.dto.ts` — 请求体 DTO（class-validator 校验）
3. `foo.service.ts` — 业务逻辑，`getOrGenerateDefault` 负责首次创建
4. `player.module.ts` — `FireormModule.forFeature` 注册 entity，`providers`/`exports` 注册 service
5. `player.controller.ts` — 添加路由，鉴权与现有接口一致
