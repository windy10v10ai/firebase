# 启动器 PR 截图的做法

改了玩家能看到的窗口或文案、需要在 Windows 本机拍图时读本文。何时拍、拍几张见 [launcher/CLAUDE.md](../../launcher/CLAUDE.md)「PR 截图」。

- **按改动补最小预览辅助**：Mac 新页面、弹窗或状态补入现有预览入口；Windows 难以进入的状态可在会话临时目录写最小反射程序。
- **测试程序与截图放会话的临时目录，不放 `dist/`**：`dist/` 只放编译出的 `Windy10v10AI.exe`，测试程序用反射加载它即可。临时文件混在里面，分不清哪个是要发布的产物
- **不走真实开局流程**：写一个测试程序，用反射加载 `dist/Windy10v10AI.exe`，`Activator.CreateInstance` 建 `MainForm`，再调用私有方法让窗口进入要拍的状态（报错提示用 `Finish(message, false)`）。`Finish` 会把 `stopping` 置为 `true`，连续拍多条时每次调用后要重置回 `false`，否则后面的提示不显示
- **每种语言单独起一个进程**，启动时先设 `CurrentUICulture`：`Strings` 在第一次被访问时就定下了语言
- **窗口放到屏幕外，用 `ShowWindow(SW_SHOWNOACTIVATE)` 显示，用 `PrintWindow(hwnd, hdc, PW_RENDERFULLCONTENT)` 出图**：不抢焦点，被全屏的游戏挡住也照样拍得到
- **不调用会枚举或结束 `dota2` 进程的方法**（`OnModeClick`、`Run`）：开发者本机常开着 Dota 在测别的改动
- **拍完逐张审图，不只确认拍到了**：对照设计稿或改动前的窗口看布局与对齐、文字（截断、意外折行、俄语撑出按钮或窗口、缺字）、图片（拉伸、挤压变形）。有问题先修再重拍，带问题的图不进 PR
- 标题栏图标会显示成测试程序的图标，正文里注明一句
- 图片存放与链接格式同 web，放 `assets` 分支的 `pr/<PR 编号>/`，见 [截图规约](../skills/web-browser-verify/references/screenshots.md) 的「图片存放」
