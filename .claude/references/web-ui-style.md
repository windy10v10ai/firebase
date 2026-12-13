# 网站界面样式规约

新增或改动网站页面与组件的内边距、可点击元素、颜色时读本文。断点与按钮选型留在 [web/CLAUDE.md](../../web/CLAUDE.md)。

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

理由见 [docs/web/design-system.md](../../docs/web/design-system.md)「可点击元素」。

- **页头、页脚这类每页都有的站内 `Link` 写 `prefetch={false}`**，正文里的链接不用加。理由见 [docs/web/README.md](../../docs/web/README.md)「渲染方式」
- **醒目的高亮只给能点的东西**：主色块、光晕、动画留给按钮和可选项，不可点的状态（如签到板上已签的格子）用克制的样式，免得玩家不知道该点哪里。能点的靠样式和动效看出能点（悬停抬起、轻微漂浮），不加「点我」之类的文字
- **能点的一律手型，靠 `globals.css` base 层的全局规则**，调用点不写 `cursor-pointer`。可点击的控件用 `<button>` 或 `<a>` / `Link`，不用 `<div onClick>`
- **能点的卡片用 `ActionCard`**（`app/components/ActionCard.tsx`）：图标底块、标题与说明、右侧 36px 圆形箭头，规格见 design-system.md「可点击卡片」。卡内不写「去 X」这类操作文字，首页暖色底上传 `translucent`
- **列表里整行是链接时右侧放 `ChevronRight`（`text-muted`），悬停要有看得见的变化**；不能点的不放箭头
- **文字链接不用橙色**：正文里的链接用 `.link-inline`（标题色加下划线），导航类链接用 `.link-hover`（静止中性、悬停提亮）
- **悬停描边随归属，只用 `*-border` 档不用满色**：属于勇士的入口用 `hover:border-season-border`，属于会员的用 `hover:border-member-border`，其余用 `.card-hover`
- **`.link-hover` 的元素上不再写 `text-*`**：文字色由它自带，元素上同时写文字色会让悬停失效。理由见 [docs/web/design-system.md](../../docs/web/design-system.md)「文字链接」
- **整行链接里子元素各自写了文字颜色时，外层的 `link-hover` 看不出变化**。这种链接改用 `group`，在子元素上写 `group-hover:`
- **需要解释的地方用 `InfoPopover`，不散写原生 `title`**：它在有鼠标时悬停展开、触屏点击展开。触发元素可以换成被解释的东西自己（表头图标、缩写列名），命中区撑满整格；短提示传 `compact`。`title` 只留给被 `truncate` 截断的文字与装饰图片的替代文本，理由见 [docs/web/design-system.md](../../docs/web/design-system.md)「提示与说明」

## 颜色

分工、取值与理由见 [docs/web/design-system.md](../../docs/web/design-system.md)。

- **调用点不写色值**，一律用 `globals.css` `@theme` 里的 token；要新颜色先加 token
- **紫（`season`）与金（`member`）只表示勇士与会员两套货币**，不用于交互反馈或通用按钮
- **交互反馈用主色标记档 `link` 系列**：当前页标记、焦点框、转圈、`.card-hover` 都是它。**`text-link` 不上文字**，只给图标与转圈；链接文字见「可点击元素」
- **功能色只上图标与图标底块**：`text-feature-*` 与 `bg-feature-*-soft`。首页卡片、头部菜单、个人主页入口卡三处用同一个颜色、同一个图标。新功能上线按 design-system.md「功能色」的扩展顺序取色，先加 token
- **品牌色只上平台自己的标识**（平台名、图标、平台自己的页面标题，如激活页），不上按钮、描边、悬停；会员页购买区的平台标签、说明条与档位卡的顶条和悬停描边是唯一例外，见 design-system.md「品牌色」。新增品牌加 token，并在 design-system.md「品牌色」登记它和站内哪个颜色同色系
- **暖色页面给外层加 `theme-warm`，不在调用点写暖色值**：它改写中性色 token，弹窗不跟着变；规格见 design-system.md「暖色主题」
- **暖色页面的页头用 `PageHero`**，页面只传图片与取景参数，不自己写页头遮罩；全宽页面放开外壳 `main` 的宽度上限（外层挂 `warm-page`，内容区挂 `warm-inner`），不用 `100vw`，也不在 `html` 上加 `container-type`；分组面板与提示条用 `.slate-panel`。规格见 design-system.md「页头图」
- **折扣标签用 `discount`，不用 `danger`**，形状与限免标签一致，见 design-system.md「状态色」
