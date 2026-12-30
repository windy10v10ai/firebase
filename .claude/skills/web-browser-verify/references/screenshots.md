# 验证宽度与 PR 截图

逐档宽度验证和 PR 截图的做法。改动涉及页面布局或外观时读本文。

## 验证宽度

页面布局有改动时，按这四档逐页验证。375、768、1024 分别是 [web/CLAUDE.md](../../../../web/CLAUDE.md)「断点」里三档的最窄处，布局最挤：

| 宽度 | 代表 | 重点看 |
|---|---|---|
| 375 | 手机主流机型 | 头部元素是否接触或折行；表单能否完整填写并提交 |
| 768 | 平板竖屏，也是头部由汉堡切回横排后最挤的一档 | 横排头部放不放得下；两列卡片与表单分栏有没有被挤压 |
| 1024 | 电脑档起点，`lg:` 刚生效 | 三列卡片里的按钮文字是否溢出；头部 ID 文字与横排导航放不放得下，俄语已登录最挤 |
| 1280 | PC | 内容区居中与留白是否正常；与改动前是否一致 |

每档按「语言范围」过对应的语言，确认三件事：无横向滚动、无元素超出视口、头部元素互不接触。俄语文案最长，中英文放得下的按钮、卡片标题、横排导航，俄语可能撑破。用 `resize_window` 切宽度，用 `javascript_tool` 量 `document.documentElement.scrollWidth > innerWidth` 与元素的 `getBoundingClientRect()`，不要只靠肉眼看截图。

### 语言范围

默认只过中文，英、俄按画面逐张加，不按整个 PR 一刀切：同一个 PR 里可以有的图三种语言，有的只有中文。

| 画面 | 语言 |
|---|---|
| 关键画面：新页面、新区块、大幅改布局的地方，按钮、导航、卡片标题这类宽度有限且文案变长的位置 | 中、英、俄，三张范围和尺寸相同，方便对比 |
| 其余画面：小处文字改动、只换图标或数据、布局没变的页面 | 只过中文 |
| 从 game 同步的觉醒、物品、技能、百科数据 | 只过中文，挑有代表性的几条（新增的、说明最长的），不逐条拍。缺译由同步自检与核对 diff 时看 `zh`、`en`、`ru` 拦住 |

改了界面文案时，英、俄有没有缺 key 不靠截图看，用脚本比对三份 `web/messages/*.json`，输出三个空数组才算过：

```bash
cd web && node -e "const k=(o,p='')=>Object.entries(o).flatMap(([a,v])=>v&&typeof v==='object'?k(v,p+a+'.'):[p+a]);const m=['zh','en','ru'].map(l=>k(require('./messages/'+l+'.json')));const all=new Set(m.flat());console.log(m.map(x=>[...all].filter(a=>!x.includes(a))))"
```

**更宽的分辨率不用单独跑。** 外框在 1280 封顶（`max-w-7xl`），1280 以上只增加两侧留白，不会让任何元素被迫收缩，布局风险随宽度单调下降。

## PR 截图

改了页面外观，PR 正文里要放改动后的截图。

**默认只拍改动后，不拍改动前。** 读者要看的是页面现在长什么样，改动前的样子线上和历史 PR 里都查得到，每次都起基线拍一遍成本翻倍。只有两种情况放前后对比：用户明确要求；或者这个改动的价值就在细节差异上，比如微调间距、字号、配色，或声称外观不变的依赖升级、构建器替换、公共组件重构，不摆在一起看不出变没变。

**只要 PR 碰到页面，就放图，不管前后有没有差异。** 不要用测量数据代替截图——哈希、坐标、计算色都是写 PR 的人自己算的，review 的人既无法复核，也看不出页面长什么样。截图是他们唯一能用眼睛直接判断的证据。测量数据是补充，不是替代。

「这个 PR 本来就不打算改外观」尤其不是免拍的理由：升级依赖、换构建器、改公共组件都可能带出非预期的差异，那种情况最需要留图。

**拍哪些**：每个被这个 PR 碰到的页面，375 与 1280 两档，语言按「语言范围」逐张定。俄语最长，布局问题多半先出在它身上。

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

三种语言分三次拍，加 `--accept-lang=zh-CN` / `en-US` / `ru-RU` 指定；不加时无头 Chrome 的 `Accept-Language` 与浏览器里的不同，会拍出另一种语言的页面。前后两张须使用同一组 `--window-size` 与 `--accept-lang`，同一条命令、同一个 Chrome profile。用 Playwright 拍时按 [web-browser-verify](../SKILL.md) 第 8 步写 `NEXT_LOCALE` cookie。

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

逐档逐语言的浏览器验证与拍图量大时值得派子代理，交接写法见 [web-browser-verify](../SKILL.md) 的「交给子代理」。验收仍归主会话。
