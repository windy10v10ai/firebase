# API 测试细则

写或改 `api/` 的测试、造测试数据前读本文。校验命令与「Jest 只通过 npm 脚本跑」见 [api/CLAUDE.md](../../api/CLAUDE.md)。

## 测试写多少

**每条测试都会在每个 PR 的 CI 里重跑，所以按接口的重要程度给预算，不要把分支逐个铺开。** 测试的价值是挡住会造成损失的错误，不是覆盖率数字；写多了只会让每个人的每次提交都多等一会儿。

- **碰积分、会员、支付、扣费的链路**：边界与失败路径都要覆盖。这类错了直接损害玩家，慢一点也值得
- **只读的展示类接口**（昵称头像这种）：一条打通主流程即可，取不到时的兜底顺带在同一条里断言
- **同一段逻辑里的多个阈值**（各种 TTL、各种时长）挑一组有代表性的写一条，不要每个阈值一条
- **guard 的通用行为不逐个接口重复验**，理由见本节末尾
- **能用 unit 覆盖的就不写 e2e**：e2e 要起模拟器，单条的代价比 unit 高一个量级。e2e 只留「这条路由接得通、响应形状对」这类靠 unit 验不到的

- **给已有接口补挂 `@AllowWeb()` 不需要新开 e2e 用例**：归属校验（自己 200 / 别人 403 / 无 token 401；挂了 `@AllowViewOthers()` 的看公开开关）是 `auth.guard.ts` 里对所有带 `:steamId` 路由的通用逻辑，已在 [player-info-web.e2e-spec.ts](../../api/test/player-info-web.e2e-spec.ts) 验证过一次，不必逐个接口重复验证。只有装饰器改动之外还有新业务逻辑时才写新用例

## 测试数据构造

**优先调 API 造数据，不要手写 Firestore 文档。**

手写文档的数据形状不经任何校验：字段名拼错、缺字段、类型不符都不会报错，测试通过也不能说明被测代码正确。走 API 时形状由生产代码产生，entity 变更后无需同步修改构造逻辑，并且顺带覆盖了上游链路。

本地凭据在 `api/.env.local` 里，本地主机的 key 是 `local-apikey-a`。造一个「已下单但没激活的会员」需要两步，都有现成接口：

```bash
# 建玩家（结算、激活等接口都要求玩家已存在）
curl -H "x-api-key: local-apikey-a" "http://localhost:3001/api/game/start?steamIds=<id>&matchId=1&version=test"
# 造一张未激活订单：webhook 的 remark 不放 Dota2 ID，订单会存下来但激活失败
curl -X POST "http://localhost:3001/api/afdian/webhook?token=afdian-webhook" -H "Content-Type: application/json" -d '{...}'
```

**请求体里的业务字段必须取真实值。** 爱发电订单的 `plan_id` 若填一个不存在的值，`getOrderType` 会归入 `OrderType.others`，激活返回 false，而接口仍返回 201，只有日志能看出差别。枚举值取自源码，不要自造。

只有 API 无法构造的状态才直接写 emulator：已过期的会员、线上遗留的旧格式字段、脏数据。此时需在 PR 中说明绕过 API 的原因。

直写时用 `getTestFirestore()`（[util-firestore.ts](../../api/test/util/util-firestore.ts)），不要用 `getFirestore()`：后者拿到的是默认 project，与被测应用不在同一份数据里，理由见 [api/CLAUDE.md](../../api/CLAUDE.md)「常见坑」里 project 隔离那一条。

**每个 e2e 文件用自己的一段 steamId，不要和别的文件重复。** 一个 jest worker 会先后跑多个文件、共用一份数据，撞号时前一个文件留下的玩家会带进后一个。

## E2E 测试规范

- **有 Firestore 持久化副作用的 bug 必须先写 e2e 复现（验证 bug 确实发生），再修复，再验证测试通过**
- E2E 用 `test/` 目录下的 `*.e2e-spec.ts`，通过 HTTP 请求验证完整行为（包括持久化后重新读取）
- 各测试用例使用独立 steamId（不同用例间不共享），避免状态污染
- **用接口真实的调用身份发请求**：游戏调的用本地主机 key，网站调的用网页登录（`createIdTokenForSteamId`）。不为了让测试通过而给接口放宽来源
- 工具函数放 `test/util/` 下复用
