---
name: web-browser-verify
description: web/ 改动涉及页面行为时，用 Playwright 驱动无头 Chrome 做真实点击/截图/console 检查
---

# 用 Playwright 验证 web/ 的页面行为

适用场景见 [web/CLAUDE.md](../../../web/CLAUDE.md) 的「浏览器验证」：只要改动会影响网站页面行为，就走这里，curl、控制台 `fetch`、unit、e2e 都不能替代。

整套逐档、逐语言的验证与 PR 截图量大，值得派子代理跑，交接写法见文末「交给子代理」；主会话只备环境、看回报、审截图。只验一两个页面的小改动，主会话直接做。

审截图不只确认拍到了：主会话逐张对照设计稿（画布或用户确认过的方案）看布局与对齐（同组元素对齐方式一致、该居中的没偏一边）、文字（截断、意外折行、缺字、单复数）、图片（拉伸、挤压变形、尺寸与设计稿差太多）。console 干净、没有横向溢出不等于版面对。有问题先修再重拍，带问题的图不进 PR；交接里也让子代理按这三项逐张回报。

## 步骤

1. 生产构建起服务：`cd web && npm run build && npm start`（不要用 dev server，左下角开发指示器会入镜）。**要登录态的页面是例外**，见下面「验证要登录的页面」
2. 在 `web/.browser-verify/`（已被 `.gitignore` 排除，跑完不用清理）下写一次性驱动脚本，`require('../scripts/browser-verify')` 引入公共部分
3. 按 [screenshots.md](references/screenshots.md) 的「验证宽度」逐档过，档位以那一节为准；每档要过的语言见同文件「语言范围」，切换方法见第 8 步
4. 真实交互用 `page.click()` / `page.fill()`，不要 `eval el.value = ...`——React 受控输入的 `onChange` 不会被后者触发
5. 每档用 `page.screenshot()` 存到 `web/.browser-verify/screenshots/`，后续贴 PR 时按 [screenshots.md](references/screenshots.md) 的「PR 截图」操作
6. 每档检查 `withPage` 返回的 console 错误数组，非空就是回归。`MISSING_MESSAGE` 要当回归看——i18n key 缺失不会让页面崩，只会渲染成空白或 key 本身，肉眼扫截图看不出来，只有 console 里有
7. 量到横向溢出时，把越界的元素也一并列出来（遍历 `getBoundingClientRect().right > innerWidth`），光有 `scrollWidth` 定位不到是谁撑的。**`opacity-0`、`visibility:hidden` 的元素照样占布局**，藏起来的浮层一样会把页面撑宽
8. 网站标准支持中、英、俄三种语言，每次验证三种都过，不只是改了文案才过。两个理由：一种语言有文案、另一种缺 key 的情况很常见，只跑一种等于没测；**俄语文案最长**，同一个按钮、卡片标题、横排导航，中英文放得下俄语可能撑破，布局改动最容易在俄语上出问题。公共部分导出了 `LOCALES`（`['zh', 'en', 'ru']`），`withPage` 的第四个参数传语言，内部写 `NEXT_LOCALE` cookie——cookie 优先于 `Accept-Language`（见 [web/i18n/request.ts](../../../web/i18n/request.ts)），拍出来的语言不随本机设置变：

   ```js
   for (const locale of LOCALES) {
     const errors = await withPage(browser, VIEWPORTS[375], async (page) => { /* ... */ }, locale);
   }
   ```

   自己建 context 时同样写 cookie：`context.addCookies([{ name: 'NEXT_LOCALE', value: 'ru', domain: 'localhost', path: '/' }])`。无头 Chrome CLI 截图用 `--accept-lang=zh-CN` / `en-US` / `ru-RU` 分三次拍。**俄语里残留的英文不一定是漏译**：英雄名与技能说明是同步进来的游戏数据，目前只有中英两份

## 示例

```js
// web/.browser-verify/verify.js
const path = require('path');

const { VIEWPORTS, LOCALES, launchChrome, withPage, hasHorizontalOverflow } = require('../scripts/browser-verify');

const BASE_URL = 'http://localhost:3000';

(async () => {
  const browser = await launchChrome();

  for (const locale of LOCALES) {
    for (const name of Object.keys(VIEWPORTS)) { // 档位见 references/screenshots.md 的「验证宽度」
      const tag = `${locale}-${name}`;
      const errors = await withPage(
        browser,
        VIEWPORTS[name],
        async (page) => {
          await page.goto(BASE_URL, { waitUntil: 'networkidle' });
          await page.screenshot({ path: path.join(__dirname, 'screenshots', `home-${tag}.png`) });

          // 按 href 定位，不按文案：文案随语言变；加 :visible 跳过窄屏收起的横排导航
          await page.locator('a[href="/launch"]:visible').first().click();
          await page.waitForLoadState('networkidle');

          const overflow = await hasHorizontalOverflow(page);
          console.log(`[${tag}] 横向溢出: ${overflow}`);

          const lang = await page.evaluate(() => document.documentElement.lang);
          console.log(`[${tag}] html lang: ${lang}`);
        },
        locale,
      );

      if (errors.length > 0) {
        console.error(`[${tag}] console 错误:`, errors);
      }
    }
  }

  await browser.close();
})();
```

## 验证要登录的页面

**这类页面只能用 dev server。** [web/config/firebase.ts](../../../web/config/firebase.ts) 只在 `NODE_ENV === 'development'` 时连 Auth 模拟器，`npm start` 起的生产构建拿不到模拟器签的 token，登不进去。改用 `npm run dev`，并注入 CSS 挡掉左下角的开发指示器，截图才干净：

```js
await page.addStyleTag({ content: 'nextjs-portal { display: none !important; }' });
```

拿登录态的做法——**只替换 Steam 换 token 这一次请求**，之后所有接口都打真后端、真写 Firestore：

1. 起 Firestore + Auth 模拟器与 API（见根目录 [CLAUDE.md](../../CLAUDE.md) 的「本地开发」）
2. 用 firebase-admin 往模拟器里塞一个测试玩家，并给同一个 id 签一个 custom token。**必须在 `api/` 目录下执行**：`firebase-admin/app` 这类 subpath export 只能从 `api/node_modules` 解析，脚本放在别处、又用绝对路径执行时解析不到。用 `node -e` 直接跑，不落文件，也就不用记得删；token 写到 scratchpad：

   ```bash
   cd api && TOKEN_FILE=<scratchpad>/token.txt node -e "
   const { initializeApp } = require('firebase-admin/app');
   const { getFirestore } = require('firebase-admin/firestore');
   const { getAuth } = require('firebase-admin/auth');
   process.env.FIRESTORE_EMULATOR_HOST = 'localhost:8080';
   process.env.FIREBASE_AUTH_EMULATOR_HOST = 'localhost:9099';
   const S = '900000001';
   (async () => {
     const app = initializeApp({ projectId: 'windy10v10ai' });
     const db = getFirestore(app);
     await db.collection('Players').doc(S).set({
       id: S, matchCount: 862, winCount: 471, disconnectCount: 3,
       conductPoint: 10000, commendCount: 128, reportCount: 4, lastMatchTime: new Date(),
       seasonPointTotal: 39200, usedSeasonPoint: 0,
       memberPointTotal: 16900, usedMemberPoint: 0, usedLevel: 0,
     });
     await db.collection('PlayerProperty').doc(S).delete().catch(() => {});
     require('fs').writeFileSync(process.env.TOKEN_FILE, await getAuth(app).createCustomToken(S));
     process.exit(0);
   })();
   "
   ```

   `Players` 的字段以 `api/` 里的 entity 为准，新增了页面直接读的字段就补进来。要测会员态再往 `Members` 塞一条
3. Playwright 里拦掉换 token 的那一次请求，塞进上一步的 custom token：

   ```js
   await page.route('**/api/auth/steam/verify', (route) =>
     route.fulfill({
       status: 201,
       contentType: 'application/json',
       body: JSON.stringify({ customToken: TOKEN }),
     }),
   );
   await page.goto(`${BASE_URL}/login/callback?next=${encodeURIComponent(target)}`, { waitUntil: 'networkidle' });
   await page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 15000 });
   ```

4. 之后正常点按钮、填表单，用 `page.waitForResponse()` 确认请求方法与状态码，跑完直接查模拟器里的 Firestore 文档复核写入结果

做前后对比时，基线与本分支的 dev server 要同时跑在 3000 以外的端口，而 API 的 CORS 白名单只有 `http://localhost:3000`。在 Playwright 里代发 API 请求并补上跨域头，请求仍然打真后端：

```js
await page.route('http://localhost:3001/**', async (route) => {
  const response = await route.fetch();
  await route.fulfill({
    response,
    headers: {
      ...response.headers(),
      'access-control-allow-origin': new URL(BASE_URL).origin,
      'access-control-allow-headers': 'authorization,content-type',
      'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
    },
  });
});
```

几个坑：

- **测试玩家的字段要塞全**。页面会直接读 `matchCount.toLocaleString()` 这类字段，少一个就白屏，而报错只在 console 里
- **登录态和未登录态都要过**。头部在两种状态下不是同一套元素，只测一种会漏掉另一种才出现的布局问题。**俄语已登录的 1024 是头部最挤的组合**：电脑档登录后多出 ID 文字与退出按钮，再叠上俄语最长的导航文案，只测未登录会漏掉
- **横排导航在窄屏是 `hidden md:flex`**，元素还在 DOM 里。按文案取元素时会命中不可见的那一个，定位要限定到具体区域
- **驱动脚本一律写成 `.js`，不要写 `.cjs`**：`eslint-config-next` 只给 `.js/.jsx/.ts/.tsx` 注册 `import` 插件，`web/` 下多一个 `.cjs`（哪怕在被 `.gitignore` 排除的 `.browser-verify/` 里）会让 `npm run lint` 整个挂掉，报的是「找不到 import 插件」这种与文件无关的配置错，很难联想到是临时脚本引起的

## 交给子代理

浏览器验证（逐档宽度与语言点页面、量溢出、看 console）和 PR 截图（拍图、传 `assets` 分支、查链接，要前后对比时还有起基线）都是机械劳动，等加载、写脚本、读截图在主会话里来回几轮，消耗远高于写一份交接。派子代理去做，它要能判断排版；一轮派一个，改完复验再派一个。

派之前主会话备好环境：本分支的服务、模拟器、测试数据、custom token 都就绪，token 文件路径写进交接；要前后对比时基线目录也已经 `npm ci` 过，子代理只需要起基线那一个 server。

交接里写全，子代理是冷启动：

- 改了什么、要验哪些页面与状态（登录 / 未登录、各付款标签、弹窗各步），每步期待看到什么
- 读本技能按步骤做，宽度与语言按 [screenshots.md](references/screenshots.md) 的「验证宽度」
- 要带回的东西：每档有没有横向溢出、越界元素、截断、console 错误（含 `MISSING_MESSAGE`）、接口状态码，截图路径；拍 PR 截图时带回 raw 链接

指令里还要写死这几条，不要让它自己发挥：

- **哪些进程不许碰**：已经跑着的 dev server、API、模拟器一律不重启不 kill，也不许再跑 `npm run start`（会撞端口，`run-p` 连带把兄弟进程杀掉）
- **只在 `assets` 的 worktree 里 commit**，不许在主检出 commit 或切分支，推完把 worktree 删掉
- **图片路径带 PR 编号和版本号**，重拍换新版本目录，理由见 [screenshots.md](references/screenshots.md) 的「图片存放」
- **中、英、俄三种语言都拍**，文件名带语言（`ru-home-375.png`，前后对比时加 `before-` / `after-` 前缀），语言用 `NEXT_LOCALE` cookie 指定
- **等长任务用前台 Bash 加大 timeout**（`timeout: 900000`），不要 `run_in_background`。子代理把等待丢到后台后会直接结束这一轮，要主会话再叫醒它，一来一回比直接等还慢

验收归主会话：数文件个数、抽查几条 raw 链接的状态码、挑一两张最容易出问题的图（俄语、375）看内容对不对。**刚推完的 raw 链接可能 404**，那是 CDN 缓存，隔一会儿重试，不要当成漏传。

## 例外：非 Playwright 路径

仅当当前会话跑在 Claude Desktop 里、且场景依赖真实登录态时，可以换用内置浏览器省一步登录；`mcp__claude-in-chrome__*` 留作前两者都不可用时的兜底。其他情况走上面的 Playwright 路径，它不依赖运行环境。

- 打开外部站点（非 `localhost`）用 `preview_start` 并传 `url`，它会新开一个 tab；`navigate` 直接跳外部域名会返回 denied。进入站点后，同源内的跳转用 `navigate` 正常
- 内置浏览器的 network 面板可能不记录跨域 XHR。拿不到请求记录时，改用页面内 `javascript_tool` 发同样的请求读状态码与响应体，并确认 console 没有 CORS 报错（Playwright 路径用 `page.on('response')` 直接拿跨域响应，不受此限制）
