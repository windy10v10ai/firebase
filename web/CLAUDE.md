# web/ 规约

Next.js 前端，部署在 Firebase App Hosting（windy10v10ai.com）。全仓库通用约定见根目录 [CLAUDE.md](../.claude/CLAUDE.md)。

## 本地开发

`cd web && npm run dev`

浏览器用相对路径调 API，由 `next.config.ts` 的 rewrite 转发到 `API_ORIGIN`。三个环境变量文件按 Next 的固定语义分工：

| 文件 | Next 何时读取 | 进 git | 内容 |
|---|---|---|---|
| `.env` | 所有环境，优先级最低 | 是 | 兜底值，生产函数地址 `https://asia-northeast1-windy10v10ai.cloudfunctions.net/client` |
| `.env.development` | 仅 `next dev` | 是 | 本机 API `http://localhost:3001` |
| `.env.local` | 除 test 外所有环境，覆盖前两者 | 否 | 仅供个人临时覆盖（ngrok、拿本地页面打生产接口排查） |

本地开发不需要任何手工配置，`.env.development` 已经指向本机 API。

四条约束：

- **`API_ORIGIN` 不带 `NEXT_PUBLIC_` 前缀**：它只是转发目的地，页面代码不该拿到 API 域名。要进客户端包的变量（`NEXT_PUBLIC_FIREBASE_*`）仍必须带前缀，否则静默为 undefined
- **`.env.local` 不能进 git**。它在 `next build` 时同样生效，一旦提交，App Hosting 的生产构建会被本地值覆盖。需要共享的本地配置写进 `.env.development`
- **初始化 Firebase SDK 只用 `NEXT_PUBLIC_FIREBASE_*`，不要用 App Hosting 注入的 `FIREBASE_WEBAPP_CONFIG`**。那份配置由 Firebase 服务端生成，字段跟着项目资源走，含有本站用不到也无法控制的值（如已废弃的 `databaseURL`），本地也拿不到同一份
- **`next.config.ts` 的 `/api` 转发不是开发便利设施**：网站的所有接口请求都走它。入口清单见 [docs/api/README.md](../docs/api/README.md) 的「对外入口」

网站不放密钥：浏览器拿得到的值按定义都是公开的（Firebase Web SDK 配置、GA4 measurement ID 皆然）。真需要服务端密钥时走 App Hosting 的 secret 绑定，不进文件。

## API 鉴权

网站登录后请求带 `Authorization: Bearer <Firebase ID Token>`，uid 就是 Dota2 32 位账号 ID。**新调一个之前网站没用过的接口，要先确认 API 侧挂了 `@AllowWeb()`**，否则一律 401；这条挂在 [api/CLAUDE.md](../api/CLAUDE.md) 常见坑里。路由参数 `:steamId` 与 uid 不一致会被 guard 拒绝，网站不用自己做归属校验；个人主页、属性、觉醒的读接口例外，对别人开放并裁剪字段，见 [docs/web/README.md](../docs/web/README.md)「别人看到的个人主页」。架构见 [docs/web/README.md](../docs/web/README.md)「鉴权设计」。

## 统计

理由见 [docs/web/README.md](../docs/web/README.md)「统计」。

- **事件发在哪端，看浏览器在不在场**：页面浏览、登录成功这类浏览器行为用 `app/lib/analytics.ts` 的 `trackEvent`；加点、洗点、觉醒、签到这些改数据的动作由 API 在服务端发，网站不再发一次，否则同一件事记两遍
- **不用 `firebase/analytics`（`getAnalytics`、`logEvent`）**：它初始化时要多取一次远端配置，等于多一个可能到不了的域名；我们只需要 gtag 发事件这一件事
- **登录态变化时设 user_id**，只在 `AuthProvider` 那一处维护，退出时传 `null`
- **测量 ID 读 `NEXT_PUBLIC_GA_MEASUREMENT_ID`**，留空即不加载 gtag。它是公开值，按上面「本地开发」的规约可以进 git

## 数据请求与缓存

理由与分档见 [docs/web/README.md](../docs/web/README.md)「数据缓存」。

- **页面取 API 数据一律用 `useQuery`，查询定义写在 `app/lib/queries.ts`**：key、取数函数、档位都在那里定，页面只写 `useQuery(xxxQuery(steamId))`，不手写 `useEffect` 发请求，也不在调用点填 `staleTime` / `gcTime`
- **新数据先选档**：玩家来这一页是为了操作的用 `realtime`，主要用来看的用 `short`，几乎不变或全体共用的用 `long`；拿不准时选更实时的那一档
- **玩家相关的 key 以 `playerKey(steamId)` 开头；网站写操作会改变的数据挂在 `playerStateKey(steamId)` 下**。写操作后的失效只清状态组，新数据会被加点、觉醒、签到、付款之类改变就放进去，不会就放在外面，放错了要么清不掉、要么白白重新请求
- **写操作成功后必须更新缓存**：接口返回了最新数据用 `applyPlayerWrite`，没返回的用 `invalidatePlayerState`；只调写接口、不碰缓存，别的页面会继续显示旧值
- **不加 HTTP `Cache-Control`，不把缓存存进 localStorage**

## 界面文案

- **只告诉玩家怎么做，不解释为什么这样设计**：平台限制、技术原因、方案取舍不进界面文案。写「付款时请在留言里填写你的 Dota2 好友 ID」，不写「Ko-fi 带不了 ID，所以请……」；理由留在设计文档与 PR
- **说明启动器做了什么时（签名政策、隐私说明），用玩家能懂、让人安心的短句**：一件事一句话，说它对玩家有什么用；不写文件路径、文件夹名这类技术细节，也不展开卸载、清理步骤。路径和细节读起来像在藏东西，反而让人害怕
- **法律页（用户协议、隐私政策、商业披露）用客观中立的陈述**：小标题用名词，不写问答式标题，不写过细的行为细节和额外承诺
- **进度和时间提示按玩家口吻写**：进度写累计数，下一步写还差多少，句子式的进度与说明文案不用分数，不用系统提示腔；字数计数、可用/总属性点这类紧凑的计数器和数值块可以用「x / y」。「已签 9 / 28，再签 5 天领 2 天会员」→「累计签到9天」「还有3天，可以领取洗点券」；「明天北京时间 08:00 后再来」→「每天早上8点刷新（北京时间）」。写文案时自己先站在玩家角度逐条读一遍；设计把关、代码审查、PR 验收碰到界面文案时，同样逐条审「玩家读着是否自然」
- **中文里数字前后不加空格**：「累计签到9天」「6周年」；要强调数字用加粗或字色，不靠空格
- **几段信息分开呈现，不用「·」拼成一行**：拆成各自的标签、分行或表格列。「·」拼接是 AI 生成界面的典型痕迹，玩家也分不清哪段是主信息
- **中文标题、副标题要分行时按意思断**：断在停顿处（逗号后、短语之间），不把一个词拆到两行，如「DOTA2 10v10 AI / 自定义地图」。手动断行用 `<br>` 或分成两个块，只在会折行的宽度生效；英文、俄文照常自动折行

## 文案里的启动方式

用词与入口写法见 [terminology.md](../.claude/references/terminology.md)，理由见 [docs/web/README.md](../docs/web/README.md) 的「启动方式与命名」。

- **两种启动方式的对比只写在 `/launch`**，别的页面放一句提示加链接
- **网站侧的启动器版本号只在 `app/launch/launcher.ts` 定**，下载链接与页面上的版本跟着变；安装包放哪、API 侧版本号与 sha256 怎么改见 [launcher/README.md](../launcher/README.md)「发布」。`LAUNCHER_MAC_VERSION` 为 `null` 时页面不显示 Mac tab。玩家存下来的文件名由 `next.config.ts` 的 `Content-Disposition` 按扩展名固定

## 加载态

页面一出现就是最终结构，之后只有数值在变；首屏打开与站内跳转都适用。为什么这样定见 [docs/web/README.md](../docs/web/README.md)「加载态」。

- **登录形态直接读 `useAuth()`，不写加载中分支。** `AuthState` 只有 `authenticated` / `unauthenticated` 两态，首屏初值来自根 layout 读到的 `player-uid` cookie。这个 cookie 只在 `AuthProvider` 的 `onAuthStateChanged` 里写和删；它不是凭据，不得用于鉴权、跳转或归属判断
- **本人版与访客版的结构差异只看 `useIsSelf(steamId)`**，不看接口返回里有没有某个字段：前者首屏就定，后者要等数据，会让块在加载后多出或消失
- **请求不等登录态。** `apiFetch` 取 token 前已经 `await auth.authStateReady()`，页面不写「登录态恢复后再发请求」的判断
- **加载中渲染真实布局，必有值的位置放骨架块。** 用 `app/components/ui/skeleton.tsx`，放在字段原位（`{value ?? <Skeleton />}`）。不写替换整页的占位组件：那是第二套布局，要手工与真实页面保持同尺寸，改一处就会跳
- **可能本来就为空的位置不放骨架，只占位。** 如非会员的会员行：容器用 `min-h-*` 按行高留出空间，数据到了原地填入。骨架块预告「这里马上有内容」，内容可能不存在时会误导
- **游戏图标与 lucide 线条图标不混用**，取值与「哪些指标该配图标」见 [docs/web/design-system.md](../docs/web/design-system.md) 第 7 节；金色只表示会员，唯一的例外是近期战绩的等级圈，见同一份文档第 6 节
- **尺寸由容器定，不由内容定。** 高度可能随文案长度变化的行加 `truncate` 不折行，父级 flex 项加 `min-w-0`；图片放进固定尺寸的容器，没到或加载失败时显示兜底图标
- **失败态可以整块替换。** 401 换成登录面板、403 / 404 换成说明，这是用户预期内的切换
- **不加路由级 `loading.tsx`。** 它在跳转时显示整页 fallback，等于第二套布局

改动涉及加载过程时，浏览器验证要量 CLS：Playwright 里用 `PerformanceObserver` 收 `layout-shift`，首屏到数据加载完应接近 0；再用禁用 JS 的 context 打开，确认首帧 HTML 已经是最终结构。

## 多语言

理由见 [docs/web/README.md](../docs/web/README.md)「多语言」。

- **网站标准支持中文、英文、俄语三种语言**：新增或改动界面文案时，`messages/zh.json`、`en.json`、`ru.json` 在同一个 PR 里一起改，三份的 key 保持一致。回落英文只用于接入一种新语言的过渡期，不是日常新增文案少写一种语言的理由
- **语言清单只写在 `i18n/locales.ts`**：代码、单字标记、母语名在同一处，新增语言改这一个数组，探测、cookie 校验、切换列表跟着变
- **新语言可以只译一部分**，`messages/<locale>.json` 缺的 key 由 `i18n/messages.ts` 合并英文补上；**`messages/en.json` 必须齐全**，它是兜底的那一份，缺 key 就没有东西可回落
- **新页面要设标签页标题**：页面名取自现有的 i18n key（通常是导航文案），用 `app/lib/page-title.ts` 的 `pageTitle(namespace, key)` 生成 `generateMetadata`，品牌后缀由模板拼接，不手写。客户端页面导不出 metadata，在同目录加一个只返回 `children` 的 `layout.tsx` 来挂。标题格式的理由见 [docs/web/README.md](../docs/web/README.md)「其他页面决定」
- **要被搜到的新公开页**：`pageTitle` 第三个参数传 `{ path, snippet }`，生成规范地址与搜索结果摘要（三种语言写在 `searchSnippet` 下），并把路径加进 `app/sitemap.ts`；理由见同一节
- **分享卡片的标签由根 layout 统一给出**，新页面不用写；要给某个页面换卡片时，`openGraph` / `twitter` 会整块覆盖上层，`siteName`、`images` 要带全。数据只能来自匿名读接口，字段限于访客能看的，规则与理由见 [docs/web/README.md](../docs/web/README.md)「链接分享卡片」
- **组件里取语言用 `useLocale()`，cookie 名用 `LOCALE_COOKIE`**，不写字面量
- **语言控件不得超过 44px 宽**：再宽在 375 会把头部这一行顶出视口
- **横排导航加项前先确认放得下**：768 最多四项，让位的项在 `config/nav.ts` 标 `desktopOnly`；新增语言要量 1024 已登录这一档，放不下六项就在 `i18n/locales.ts` 给它标 `compactNav`
- **俄文译法先查 game 仓库的 `game/resource/addon_russian.txt`**，游戏里已有的说法照搬，勇士积分、勇士等级、会员积分、会员等级四个词也一样（Боевые очки、Боевой уровень、Очки подписки、Уровень подписки），句中随语法变格
- **俄文里带数量的句子用 ICU plural 写全 `one` / `few` / `many` / `other`**，英文原文没有 plural 也一样；传入的参数必须是数字，不能是 `toLocaleString()` 之后的字符串
- **浏览器验证与 PR 截图要过哪些语言**见 [语言范围](../.claude/skills/web-browser-verify/references/screenshots.md)：布局和固定宽高的文字三种都过，俄语最长、最容易撑破；会自动换行的说明文字只过中文，并用脚本比对缺 key（缺 key 不会让页面崩，只在 console 的 `MISSING_MESSAGE` 里看得到）

## 断点

只用 `md:`（768）与 `lg:`（1024），不写 `sm:`、`xl:`、`2xl:`。三档各呈现什么、为什么这样分见 [docs/web/README.md](../docs/web/README.md)「页面宽度与屏幕档位」。

| 档位 | 宽度 | 前缀 |
|---|---|---|
| 手机 | < 768 | 无前缀 |
| 平板 | 768–1023 | `md:` |
| 电脑 | ≥ 1024 | `lg:` |

- **靠鼠标才成立的写 `lg:`，不写 `md:`。** 较矮的按钮（`min-h-11 lg:min-h-10`）、常驻的次要按钮、完整的账号文字都是这类；平板和手机一样按触控处理
- **成排的条目卡网格写 `md:grid-cols-2 lg:grid-cols-3`。** 只有两项的卡组（如会员平台卡）到 `md:grid-cols-2` 为止
- **头部控件 `lg` 以下 44px 高，`lg:` 起 36px；菜单行不低于 44px**，头部里新加控件照这个尺寸；带底色的控件加 `header-control`、竖分隔线加 `header-divider`，首页顶部头部透明时它们才会换成半透明底
- **头部吸顶**：页面里新加 `top` 吸顶元素时，偏移写 `top-[calc(var(--header-height)+<余量>)]`，否则会钻到头部底下。锚点跳转与 `scrollIntoView` 已由 `html` 的 `scroll-padding-top` 让出头部高度，`scroll-mt-*` 只写自己的余量，不再加头部高度，两者会叠加
- **容器查询（`@container` 配 `@sm:` 等）不受此限。** 它按所在卡片的宽度分栏，与屏幕档位无关

## 内边距、可点击元素、颜色

写页面与组件的内边距（`.card-pad` 系列）、可点击元素（链接、卡片、按钮手型、`InfoPopover`）、颜色 token 的规约在 [.claude/references/web-ui-style.md](../.claude/references/web-ui-style.md)，改这些样式前读它。核心两条：调用点不写 `p-*` 与色值，一律用 `globals.css` 里的类与 `@theme` token；紫（`season`）与金（`member`）只表示勇士与会员两套货币。

## 按钮

按钮颜色回答「点了花什么」，不回答「这一页讲什么」。规格与理由见 [docs/web/design-system.md](../docs/web/design-system.md)「按钮」：

| 操作 | 写法 |
|---|---|
| 真正花勇士积分的操作（重置属性弹窗、觉醒） | `.btn-season`，暂存一步用 `.btn-season-outline` |
| 属性页行内的「升1级」「升满」「激活」 | `.btn-secondary`，确认框里的确认用 `.btn-primary` |
| 真正花会员积分的操作（重置属性弹窗、觉醒） | `.btn-member` |
| 一屏里最想让人点的操作（首页首屏领积分、`/launch` 的下载） | `.btn-cta` |
| 限时活动的入口（如 6周年签到活动） | `.btn-event`（`Button` 的 `variant="event"`），黑底面板上加 `.btn-event-dark` |
| 提交、重试、跳转、去外部平台订阅或付款 | `.btn-primary`，即 `Button` 的默认 `variant` |
| 取消、次要操作 | `.btn-secondary` |
| 与主按钮并排的返回、跳过 | `.btn-ghost` |
| 清空、重置这类撤不回的入口 | `.btn-danger` |
| 登录类的第三方入口 | 次按钮外观加品牌图标，Steam 用 `SteamLoginButton`；首页首屏的登录用它的 `glass` 外观，不用 `.btn-cta` |
| 压在首页首屏图上的入口（「获得地图」「下载启动器」「个人主页」、登录） | `.btn-glass` |

- **一屏的主按钮与强调按钮只放少数几个**：多了分不出轻重，拿不准时用 `.btn-primary`
- **请求进行中用 `Button` 的 `loading`**：按钮内转圈并禁用，文案由调用方换成进行时。不盖整页遮罩
- **游戏按钮（`.btn-season`、`.btn-member`）的取值照搬游戏仓库的 `buttons.less`，不改**，觉醒页、重置属性弹窗要与游戏内同名操作长得一样
- **标题字体只收了顶栏与页面大标题的字**（`font-heading`，`.title-primary` 已带上）。改了 `navigation.*`、键名为 `title` 或以 `Title` 结尾的文案，或语言名，跑 `npm run font:heading` 并提交 `app/fonts/` 下的产物，CI 的 `font:heading:check` 会拦下漏跑的情况。文案带接口数据（玩家昵称、英雄名等）的位置不用 `font-heading`，收不全的字会退回系统字体，一行里混两种字形。理由见 [docs/web/README.md](../docs/web/README.md) 的字体一行

## 数据同步

游戏里的名字、图标、技能说明都由 `scripts/` 下的脚本从 game 仓库生成，产物不手改：

- **game 仓库有改动**：`cd web && npm run game:sync` 一条命令全量重生成，产物没变化脚本会告诉你。整条命令要 `sharp`（第一步取物品图就要），缺时先 `npm i sharp --no-save`
- **只跑单步、排查自检失败**：按 [game-sync](../.claude/skills/game-sync/SKILL.md) 技能走；一次同步的产物放同一个 PR

## 升级依赖

- **纯升级的 PR 不改页面，改页面的 PR 不升级**：混在一起，线上出了差异分不清是升级带来的还是改动带来的

## 校验

`cd web && npm run lint && npm run format:check && npx tsc --noEmit && npm run test && npm run build`

`format:check` 用 Prettier 查 `.ts` / `.tsx` / `.js` / `.mjs` / `.cjs` / `.mts` / `.css`，沿用根目录 `.prettierrc`；不通过时跑 `npm run format` 自动修正。

脚本生成的 `.ts` / `.js` 产物同样在检查范围内：生成脚本写文件前先用 Prettier 的 `format`（配合 `resolveConfig`）处理输出，不把生成文件加进忽略名单。

单元测试（Vitest）只覆盖不依赖浏览器的纯逻辑，测试文件与被测文件同目录、命名 `*.test.ts`；页面行为照常靠下面的浏览器实测。

## 浏览器验证

改动会影响网站页面行为时，最终验证要在浏览器里实际操作页面。`curl`、控制台 `fetch`、unit、e2e 都只是中间步骤，不能替代这一步。API 的 CORS、鉴权、响应格式改动同样适用，那些改动本来就是为网站做的。

- 工具：用 Playwright 驱动无头 Chrome，做法见 [web-browser-verify](../.claude/skills/web-browser-verify/SKILL.md)，不依赖运行环境是否为 Claude Desktop
- 操作真实页面：点按钮、填表单、提交，再从 network 面板确认请求方法、状态码、响应体，并确认 console 没有报错
- 布局有改动时按四档宽度、三种语言逐页验证，不要只看桌面宽度；档位与 PR 截图的做法见 [验证宽度与 PR 截图](../.claude/skills/web-browser-verify/references/screenshots.md)
- 被验证的服务由本分支启动。端口被占用时先确认归属（可能是其他会话的旧代码），不要直接接着用，也不要直接 kill
- 把做了什么操作、看到什么请求与响应写进 PR 正文的测试清单

