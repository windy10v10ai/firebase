# Git 工作流细则

切分支、多会话共用 checkout、小改动搭车、合并后清理的细则。根 [CLAUDE.md](../CLAUDE.md) 只留分支命名与推送流程。

## 切分支前的检查

动手前先检查 `git status --short`、`git branch --show-current` 和 `git worktree list`。**当前 checkout 干净且没有其他会话或进行中的分支占用时，直接在这里切新工作分支**；当前在 `develop` 就从 `develop` 切，不要仅因为可能存在别的会话而建 worktree。

当前在已合并的旧分支时，先核实对应 PR 已合并、本地 HEAD 与 PR 的末尾提交一致，且没有未提交的改动；再切回 `develop`、删除旧本地分支并切新分支。远端显示 `gone` 不等于已合并；squash merge 后，`git branch --merged` 也不一定列出旧分支。

只有当前 checkout 有未提交改动、未合并分支仍在使用，或确有其他会话共用这个 checkout 时，才用 worktree 隔离。

## 一个仓库多个会话

确有多个会话共用同一份本地仓库时，各会话用 worktree 隔离，不切换另一个会话正在使用的 checkout 或分支，避免互相覆盖工作区。

**只提交自己负责的文件。**`git commit` 前先 `git status`，确认没把别人的改动一起带进来。

## 小改动搭车

**手上有还没合并的 PR 时，零散的小改动直接并进去，不要为每一条单开一个。** 文档措辞、注释、命名、规约补充这类尤其如此——单开一个 PR，走流程的成本比改动本身还大，review 列表里也全是噪音。

搭车前确认三件事，任何一条不满足就另开分支：

- 改动与当前 PR 的主题**不冲突**。「纯升级的 PR 不改页面」这类既定规矩优先，不能为了省一个 PR 破例
- 当前 PR **还没合并**。合并前都能追加
- 改动**小到能在现有正文里一两句说清**。说不清就是它该自己占一个 PR

搭车后要把它写进当前 PR 正文的「改动说明」，不能只有 commit 没有交代。

**手上一个开着的 PR 都没有时，把这类小改动攒着，等下一个 PR 搭车，不要为它单开一个。** 规约、注释、措辞这些不急，等一会儿没有代价；单开一个 PR 的流程成本远大于改动本身。只有改动本身有时效性（挡着别人、线上有问题）才值得立刻单开。

## 合并后清理

PR 合并后立刻清理该分支，不用等提醒。清理前注意两点：

- worktree 里如果把 `node_modules` 做成指向主检出的目录链接（复用依赖、不重新安装），`git worktree remove --force` 前必须先解除链接（PowerShell `(Get-Item <worktree>\web\node_modules).Delete()`，或 `rmdir` 不带 `/s`），否则会顺着链接清空主检出的 `node_modules`。worktree 里跑过 `next build` 的，`web/.next/standalone/node_modules` 也是指向主检出的链接，删 worktree 前同样先解除。
- 仓库没设 `core.autocrlf`，Windows 上新建的 worktree 检出的是 CRLF，eslint 会对每个文件报 `Delete ␍`。只把自己改的文件转成 LF 再跑 lint，不要整仓转换。

分支在 worktree 里：

```
git worktree remove <path> --force
git branch -D <branch-name>
git worktree prune
```

分支直接切在主 checkout 上（未建 worktree）：

```
git checkout develop
git pull
git branch -D <branch-name>
```

不清理的话，遗留的 worktree 和分支会越积越多，所以这一步是收尾的默认动作而非可选项。
