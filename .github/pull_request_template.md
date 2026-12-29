## 概要

<!-- 这个 PR 做什么。完整解决某个 Issue 时另起一行写 Fixes #编号，只做了一部分写 Part of #编号，没有对应的 Issue 就不写。 -->

## 改动说明

<!-- 写「不看 diff 就不知道」的内容：用户能看到什么变化，以及关键技术决定和理由。讲不完说明该拆 PR。 -->

## 界面变化

<!-- 改了网站页面或启动器界面，就放改动后的截图。没改界面就删掉本段。 -->

## 测试清单

<!-- 只勾实际执行过的项，没执行的写「不适用」并说明原因。写明验证覆盖了什么、没覆盖什么。 -->

- [ ] `api/`：`npm run lint`、`npm run test`、`npm run test:e2e`
- [ ] `web/`：`npm run lint`、`npm run format:check`、`npm run font:heading:check`、`npx tsc --noEmit`、`npm run test`、`npm run build`
- [ ] `launcher/`：`dotnet format whitespace launcher --folder --verify-no-changes`、`launcher\build.cmd`、`launcher\test.cmd`
- [ ] 没有提交密钥、Token、服务账号文件或玩家数据
