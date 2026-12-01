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

用词与入口写法见[根目录 CLAUDE.md](../.claude/CLAUDE.md) 的「用语」，理由见 [docs/web/README.md](../docs/web/README.md) 的「启动方式与命名」。

- **两种启动方式的对比只写在 `/launch`**，别的页面放一句提示加链接
- **启动器的版本号只改 `app/launch/launcher.ts` 一处**：发新版时把 exe 以 `Windy10v10AI-<version>.exe` 放进 `public/downloads/`，删掉旧版文件；Mac 的 DMG 与 ZIP（`Windy10v10AI-<version>-macos-arm64.dmg` / `.zip`）不进 git，上传到桶 `windy10v10ai-launcher` 的 `mac/` 目录，由 `next.config.ts` 转发到 `/downloads/` 下。下载链接与页面上的版本跟着变；`LAUNCHER_MAC_VERSION` 为 `null` 时页面不显示 Mac tab。玩家存下来的名字由 `next.config.ts` 的 `Content-Disposition` 按扩展名固定为 `Windy10v10AI.exe` / `Windy10v10AI.dmg`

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
- **浏览器验证与 PR 截图三种语言都过**，不只是改了文案才过：缺 key 不会让页面崩，只在 console 的 `MISSING_MESSAGE` 里看得到；俄语文案最长，布局改动最容易在俄语上撑破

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

## 内边距

页面外壳、卡片、嵌入块三层留白在窄屏会叠加，各写各的会把 375 的正文挤掉近三成，所以按宽度收放，统一收在 `globals.css` 的三个类里。

| 类 | 用在 |
|---|---|
| `.card-pad` | 整块区域卡：身份卡、等级卡、战绩卡、会员卡、`Section`、`Notice`、激活表单 |
| `.card-pad-sm` | 网格里成排出现的条目卡：首页与个人主页的入口卡，以及同尺寸的提示条 |
| `.box-pad` | 卡片内部的嵌入块：战绩卡的概览框 |

- **调用点不写 `p-*` / `px-*` / `py-*`**，挂上面的类；要调尺度改类，全站跟着变
- 某一边要单独让位时仍挂对应的类，只用方向 utility 覆盖那一边——utility 层排在 components 层之后，覆盖总会生效
- `<dialog>` 这类自带默认内边距的元素，外层 `p-0` 清掉，内层再挂类
- 页面外壳是 `px-3 md:px-4`，不属于这三类

## 可点击元素

理由见 [docs/web/design-system.md](../docs/web/design-system.md)「可点击元素」。

- **页头、页脚这类每页都有的站内 `Link` 写 `prefetch={false}`**，正文里的链接不用加。理由见 [docs/web/README.md](../docs/web/README.md)「渲染方式」
- **醒目的高亮只给能点的东西**：主色块、光晕、动画留给按钮和可选项，不可点的状态（如签到板上已签的格子）用克制的样式，免得玩家不知道该点哪里。能点的靠样式和动效看出能点（悬停抬起、轻微漂浮），不加「点我」之类的文字
- **能点的一律手型，靠 `globals.css` base 层的全局规则**，调用点不写 `cursor-pointer`。可点击的控件用 `<button>` 或 `<a>` / `Link`，不用 `<div onClick>`
- **能点的卡片用 `ActionCard`**（`app/components/ActionCard.tsx`）：图标底块、标题与说明、右侧 36px 圆形箭头，规格见 design-system.md「可点击卡片」。卡内不写「去 X」这类操作文字，首页暖色底上传 `translucent`
- **列表里整行是链接时右侧放 `ChevronRight`（`text-muted`），悬停要有看得见的变化**；不能点的不放箭头
- **文字链接不用橙色**：正文里的链接用 `.link-inline`（标题色加下划线），导航类链接用 `.link-hover`（静止中性、悬停提亮）
- **悬停描边随归属，只用 `*-border` 档不用满色**：属于勇士的入口用 `hover:border-season-border`，属于会员的用 `hover:border-member-border`，其余用 `.card-hover`
- **`.link-hover` 的元素上不再写 `text-*`**：文字色由它自带，元素上同时写文字色会让悬停失效。理由见 [docs/web/design-system.md](../docs/web/design-system.md)「文字链接」
- **整行链接里子元素各自写了文字颜色时，外层的 `link-hover` 看不出变化**。这种链接改用 `group`，在子元素上写 `group-hover:`
- **需要解释的地方用 `InfoPopover`，不散写原生 `title`**：它在有鼠标时悬停展开、触屏点击展开。触发元素可以换成被解释的东西自己（表头图标、缩写列名），命中区撑满整格；短提示传 `compact`。`title` 只留给被 `truncate` 截断的文字与装饰图片的替代文本，理由见 [docs/web/design-system.md](../docs/web/design-system.md)「提示与说明」

## 颜色

分工、取值与理由见 [docs/web/design-system.md](../docs/web/design-system.md)。

- **调用点不写色值**，一律用 `globals.css` `@theme` 里的 token；要新颜色先加 token
- **紫（`season`）与金（`member`）只表示勇士与会员两套货币**，不用于交互反馈或通用按钮
- **交互反馈用主色标记档 `link` 系列**：当前页标记、焦点框、转圈、`.card-hover` 都是它。**`text-link` 不上文字**，只给图标与转圈；链接文字见「可点击元素」
- **功能色只上图标与图标底块**：`text-feature-*` 与 `bg-feature-*-soft`。首页卡片、头部菜单、个人主页入口卡三处用同一个颜色、同一个图标。新功能上线按 design-system.md「功能色」的扩展顺序取色，先加 token
- **品牌色只上平台自己的标识**（平台名、图标、平台自己的页面标题，如激活页），不上按钮、描边、悬停；会员页购买区的平台标签、说明条与档位卡的顶条和悬停描边是唯一例外，见 design-system.md「品牌色」。新增品牌加 token，并在 design-system.md「品牌色」登记它和站内哪个颜色同色系
- **暖色页面给外层加 `theme-warm`，不在调用点写暖色值**：它改写中性色 token，弹窗不跟着变；规格见 design-system.md「暖色主题」
- **暖色页面的页头用 `PageHero`**，页面只传图片与取景参数，不自己写页头遮罩；全宽页面放开外壳 `main` 的宽度上限（外层挂 `warm-page`，内容区挂 `warm-inner`），不用 `100vw`，也不在 `html` 上加 `container-type`；分组面板与提示条用 `.slate-panel`。规格见 design-system.md「页头图」
- **折扣标签用 `discount`，不用 `danger`**，形状与限免标签一致，见 design-system.md「状态色」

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

`format:check` 用 Prettier 查 `.ts` / `.tsx` / `.js` / `.mjs` / `.css`，沿用根目录 `.prettierrc`；不通过时跑 `npm run format` 自动修正。

脚本生成的 `.ts` / `.js` 产物同样在检查范围内：生成脚本写文件前先用 Prettier 的 `format`（配合 `resolveConfig`）处理输出，不把生成文件加进忽略名单。

单元测试（Vitest）只覆盖不依赖浏览器的纯逻辑，测试文件与被测文件同目录、命名 `*.test.ts`；页面行为照常靠下面的浏览器实测。

## 浏览器验证

改动会影响网站页面行为时，**最终验证必须在浏览器里实际操作页面**。`curl`、控制台 `fetch`、unit、e2e 都只是中间步骤，不能替代这一步。API 的 CORS、鉴权、响应格式改动同样适用——那些改动本来就是为网站做的。

- 工具：用 Playwright 驱动无头 Chrome，做法见 [.claude/skills/web-browser-verify/SKILL.md](../.claude/skills/web-browser-verify/SKILL.md)，不依赖运行环境是否为 Claude Desktop。仅当当前会话确实运行在 Claude Desktop 里、且要测的场景需要真实登录态时，可改用内置浏览器（`mcp__Claude_Browser__*`）省一步登录；`mcp__claude-in-chrome__*` 留作前两者都不可用时的兜底
- 使用 Claude 桌面版内置浏览器时：打开外部站点（非 `localhost`）用 `preview_start` 并传 `url`，它会新开一个 tab；`navigate` 直接跳外部域名会返回 denied。进入站点后，同源内的跳转用 `navigate` 正常
- 使用 Claude 桌面版内置浏览器时：它的 network 面板可能不记录跨域 XHR。拿不到请求记录时，改用页面内 `javascript_tool` 发同样的请求读状态码与响应体，并确认 console 没有 CORS 报错（Playwright 路径用 `page.on('response')` 直接拿跨域响应，不受此限制）
- 操作真实页面：点按钮、填表单、提交，再从 network 面板确认请求方法、状态码、响应体，并确认 console 没有报错
- 布局有改动时按下一节的四档宽度逐页验证，不要只看桌面宽度
- 被验证的服务必须由**本分支**启动。端口被占用时先确认归属（可能是其他会话的旧代码），不要直接接着用，也不要直接 kill
- 把做了什么操作、看到什么请求与响应写进 PR 正文的测试清单

## 验证宽度

页面布局有改动时，按这四档逐页验证。375、768、1024 分别是「断点」一节里三档的最窄处，布局最挤：

| 宽度 | 代表 | 重点看 |
|---|---|---|
| 375 | 手机主流机型 | 头部元素是否接触或折行；表单能否完整填写并提交 |
| 768 | 平板竖屏，也是头部由汉堡切回横排后最挤的一档 | 横排头部放不放得下；两列卡片与表单分栏有没有被挤压 |
| 1024 | 电脑档起点，`lg:` 刚生效 | 三列卡片里的按钮文字是否溢出；头部 ID 文字与横排导航放不放得下，俄语已登录最挤 |
| 1280 | PC | 内容区居中与留白是否正常；与改动前是否一致 |

每档中、英、俄三种语言都过，确认三件事：无横向滚动、无元素超出视口、头部元素互不接触。俄语文案最长，中英文放得下的按钮、卡片标题、横排导航，俄语可能撑破。用 `resize_window` 切宽度，用 `javascript_tool` 量 `document.documentElement.scrollWidth > innerWidth` 与元素的 `getBoundingClientRect()`，不要只靠肉眼看截图。

**更宽的分辨率不用单独跑。** 外框在 1280 封顶（`max-w-7xl`），1280 以上只增加两侧留白，不会让任何元素被迫收缩，布局风险随宽度单调下降。

## PR 截图

改了页面外观，PR 正文里要放改动后的截图。

**默认只拍改动后，不拍改动前。** 读者要看的是页面现在长什么样，改动前的样子线上和历史 PR 里都查得到，每次都起基线拍一遍成本翻倍。只有两种情况放前后对比：用户明确要求；或者这个改动的价值就在细节差异上，比如微调间距、字号、配色，或声称外观不变的依赖升级、构建器替换、公共组件重构，不摆在一起看不出变没变。

**只要 PR 碰到页面，就放图，不管前后有没有差异。** 不要用测量数据代替截图——哈希、坐标、计算色都是写 PR 的人自己算的，review 的人既无法复核，也看不出页面长什么样。截图是他们唯一能用眼睛直接判断的证据。测量数据是补充，不是替代。

「这个 PR 本来就不打算改外观」尤其不是免拍的理由：升级依赖、换构建器、改公共组件都可能带出非预期的差异，那种情况最需要留图。

**拍哪些**：每个被这个 PR 碰到的页面，375 与 1280 两档 × 中、英、俄三种语言。一种语言有文案、另一种缺 key 的情况从截图上看不出来，几组图摆在一起才拦得住；俄语最长，布局问题多半先出在它身上。

**做前后对比且没有差异时**：无头 Chrome 用同一组参数拍出来的图，页面没变就是逐字节相同的 PNG。`md5 -q` 比一下，相同就只贴一份图，把 md5 写进正文说明另一份一样——这比自算的哈希更有说服力，因为读者可以自己重拍一张对。

### 截图

**用无头 Chrome，页面用生产构建起**（`npm run build && npm start`）——dev server 左下角的开发指示器会入镜：

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --headless=old --disable-gpu --hide-scrollbars --virtual-time-budget=5000 \
  --window-size=375,700 --screenshot=out.png http://localhost:3000/regist/afdian
```

三个参数缺一不可：

- `--headless=old`：`--headless=new` 不按 `--window-size` 设布局视口，出来的图右侧内容被切掉
- `--virtual-time-budget=5000`：激活表单在 React 副作用跑完前渲染的是 `null`，截早了拍到空白页
- `--hide-scrollbars`：否则窄屏图里多一条滚动条

三种语言分三次拍，加 `--accept-lang=zh-CN` / `en-US` / `ru-RU` 指定；不加时无头 Chrome 的 `Accept-Language` 与浏览器里的不同，会拍出另一种语言的页面。前后两张须使用同一组 `--window-size` 与 `--accept-lang`，同一条命令、同一个 Chrome profile。用 Playwright 拍时按 [web-browser-verify](../.claude/skills/web-browser-verify/SKILL.md) 第 8 步写 `NEXT_LOCALE` cookie。

### 「改动前」怎么来

只在需要前后对比时才起基线。

**基线是本 PR 的 base 分支，通常是 `develop`，不是线上。** 线上 `windy10v10ai.com` 跑的是 `main`，只有当 `develop` 与 `main` 确实没有页面差异时才能直接拍线上省事。拿不准就本地起基线，不要默认拍线上。

本地起基线不用切分支，把 base 分支的 `web/` 解到临时目录单独构建，与本分支的服务同时跑在两个端口：

```bash
git archive develop web | tar x -C <临时目录>
cd <临时目录>/web && npm ci && npm run build && npx next start -p 3100
```

正文里要注明基线是哪个分支、怎么起的。

### 图片存放

**放 `assets` 孤儿分支**，不进 `develop` 的源码树。路径里要有 PR 编号，所以顺序是**先建 PR 拿到编号，再补图，再 `gh pr edit` 更新正文**：

```bash
git worktree add --detach <临时目录>/wt-assets origin/assets
cd <临时目录>/wt-assets && git checkout -B assets origin/assets
mkdir -p pr/<PR 编号> && cp <图片> pr/<PR 编号>/
git add -A && git commit -m "Add screenshots for PR #<PR 编号>" && git push origin assets
```

用完 `git worktree remove <临时目录>/wt-assets --force` 清掉。

**重拍后换新文件名**（如加 `-v2`）再改 PR 正文的链接，不要覆盖原文件：GitHub 按图片网址缓存 PR 里的图，同名覆盖后 PR 页面仍显示旧图。

正文按 raw 链接引用，仓库是公开的，Markdown 可直接渲染：

```
https://raw.githubusercontent.com/windy10v10ai/firebase/assets/pr/<PR 编号>/<名字>.png
```

推完先 `curl -o /dev/null -w '%{http_code}'` 逐个确认返回 200 再写进正文，链接拼错在 PR 里只会显示成裂图。

**重拍的图要换一条路径，不要覆盖旧文件**（`pr/<PR 编号>/v2/` 之类）。GitHub 的图片代理按 URL 缓存，同一条链接推了新内容，PR 里仍然显示旧图，看起来像没改。

放前后对比时按宽度分两种排法：

- **窄屏（375）两列并排**，`<img width="320">`。窄图并排刚好，一眼能比
- **桌面宽度（1280）上下排列**，各占一行，`<img width="760">` 或更宽。并排后每张只剩 460px，桌面版的间距、字号、对齐全看不清，比不出所以然

图片用 `<img src="..." width="...">` 控制宽度，`![]()` 语法无法限制尺寸。

**浏览器验证与拍图都派子代理**，交接写法见 [web-browser-verify](../.claude/skills/web-browser-verify/SKILL.md) 的「交给子代理」。验收仍归主会话。