# GitLite

GitLite 是一款轻量级 Git 桌面客户端。你可以直接打开本地仓库，也可以把个人项目和工作项目按账号分组，在提交前核对仓库实际使用的姓名、邮箱和 SSH 密钥。

## 下载 Windows x64 版

| 版本 | 下载 v0.1.1 | 使用方式 |
| --- | --- | --- |
| 标准安装版 | [GitLite-0.1.1-x64-setup.exe](https://github.com/Fasels/gitlite/releases/download/v0.1.1/GitLite-0.1.1-x64-setup.exe) | 按向导安装，可选桌面和开始菜单快捷方式，支持从 Windows 设置卸载。 |
| 便携版 | [GitLite-0.1.1-x64-portable.exe](https://github.com/Fasels/gitlite/releases/download/v0.1.1/GitLite-0.1.1-x64-portable.exe) | 双击运行，启动时将程序解压到临时目录，无需安装。 |

两个版本都需要 [Git for Windows](https://git-scm.com/download/win) 和 [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/)。请确保在终端运行 `git --version` 能看到版本号，并使用支持 `git switch` 和 `git restore` 的 Git。

两个版本均内置前端资源，无需安装 Node.js 或启动开发服务器。

[查看全部版本](https://github.com/Fasels/gitlite/releases) · [下载 SHA-256 校验值](https://github.com/Fasels/gitlite/releases/download/v0.1.1/SHA256SUMS.txt)

## v0.1.1 更新

- 新增「本地仓库」分组，无需创建账号即可管理项目。未配置远端的仓库只显示本地操作。
- 新增「从目录导入 Git 账号」，可在导入提交身份时一并导入匹配的仓库。
- 本机账号检测按来源分组，区分 Git 提交身份和远程登录名。账号邮箱可稍后补充，GitLite 不再根据登录名猜测邮箱。

![GitLite 深色主题下的 Log 视图，左侧是账号、仓库和分支，中间是提交图，右侧是文件列表和提交详情](docs/gitlite-log.png)

*截图来自浏览器预览模式，账号、仓库、提交和标签均为内置演示数据。*

## 第一次使用

1. **打开本地仓库。** 启动后默认选中内置的「本地仓库」。点击「添加本地 Git 仓库」即可查看已有的 Git 项目，无需添加账号或配置远端。选择子目录时会自动定位到工作树根目录，也可以用「扫描目录批量导入」一次添加多个项目。
2. **按需添加账号。** 在左侧 Git Accounts 栏点击「+」手动添加账号，或点击检测按钮导入本机 Git 身份。选择「移动到其他分组」可在账号与「本地仓库」之间移动仓库。移动只改变分组，保留磁盘文件和 Git 配置。
3. **核对提交身份。** 「本地仓库」沿用现有 Git 配置，不参与身份同步，也不能编辑或删除。其他账号下若提示「身份未同步」，先检查账号信息。需要将该身份用于此仓库时，点仓库卡片上的「同步」。
4. **检查并提交。** 在 **Local Changes** 中查看文件差异，暂存要提交的文件，再次确认提交者。输入提交说明后按 `Ctrl+Enter` 在本地提交。未配置远端时，界面会隐藏远程操作按钮。

## 从目录导入账号和仓库

1. 在左侧 **Git Accounts** 栏点击「从目录导入 Git 账号」。通过「浏览」选择单个仓库或工作区父目录后会自动扫描，也可以手动输入路径再点击「扫描」。
2. GitLite 会向下扫描最多 3 层，读取每个仓库生效的 Git 身份（包括 `includeIf` 条件配置），也会检查所选目录下的 `.gitconfig`。
3. 核对配置来源及匹配的仓库，勾选要导入的账号。相同邮箱会合并，未设置邮箱时按姓名合并。
4. 默认只导入账号。要同时添加项目，勾选「同时将匹配到的 … 个仓库导入到对应账号分组」后再导入。此操作不会改写仓库的 Git 配置。

## 日常操作

| 场景 | 操作 |
| --- | --- |
| 查看仓库状态 | 侧栏显示当前分支、未提交变更数和相对上游的领先或落后数量。按 `F5` 刷新。 |
| 查找一次提交 | 在 **Log** 中按分支或作者筛选，搜索提交信息或哈希。用 `↑` / `↓` 切换提交，点右侧文件查看差异。 |
| 审查改动 | 在并排和统一差异视图之间切换。**Local Changes** 区分已暂存、未暂存和未跟踪文件，支持批量暂存、取消暂存和 **Amend**。 |
| 管理分支 | 浏览本地分支、远程分支和标签，从指定提交创建分支，切换、合并或删除本地分支。 |
| 同步远端 | 配置远端后可在工具栏执行 **Fetch**、**Pull**、**Push**，并可使用 **Commit & Push**。打开底部 **Console** 查看命令和执行结果。 |

> [!WARNING]
> 回滚已跟踪文件会放弃未暂存的修改。**回滚未跟踪文件会永久删除该文件**。若只想把文件从本次提交中移出，请使用「取消暂存」。

## 账号与本地数据

- **账号检测**按来源分组显示结果。「Git 配置」列出提交姓名、邮箱和配置文件路径。「GitHub CLI」和「Windows 凭据管理器」列出登录名及对应站点。没有检测结果的分组会隐藏。
- **邮箱与去重**以 Git 配置为优先，同一邮箱只能导入一次。GitLite 按站点和登录名合并重复登录记录，只读取 Windows 凭据的目标和用户名。检测时可能通过 GitHub API 查询公开邮箱，没有邮箱时也可以直接勾选导入，后续再补充。
- **导入前请核对**登录名是否适合作为提交姓名。来自 GitHub CLI 和 Windows 凭据管理器的账号默认不勾选。升级会保留已导入的记录，建议核对旧版自动推断的邮箱。
- **同步到仓库**会写入仓库级 `user.name`（若账号设置了邮箱，也会写入 `user.email`，否则保留仓库现有邮箱）。指定私钥时还会设置 `core.sshCommand`。如果已有自定义 SSH 命令，GitLite 会拒绝覆盖。同步未指定密钥的账号时，只会清除符合 GitLite 模板的 SSH 命令。
- **设为全局 Git 默认身份**会修改全局姓名（若账号设置了邮箱，也会修改全局邮箱），影响没有单独配置身份的仓库。远程访问仍由本机 Git 的 HTTPS 凭据或 SSH 配置负责。
- **工作区数据**保存在 `%APPDATA%\com.gitlite.app\workspace.json`，包括账号、私钥路径和仓库路径。安装版与便携版共用此文件。复制便携版到其他电脑时，配置不会随程序迁移。从列表移除仓库或删除账号会移除相应索引，磁盘上的仓库会保留。

## 本地开发

桌面端使用 Tauri 2 和 Rust 调用系统 Git，界面使用 React 19、TypeScript、Vite 6 和 Tailwind CSS 4。

准备 Node.js、pnpm 和 Git。运行桌面端还需要 [Rust](https://rustup.rs/) 和 [Tauri 开发环境](https://v2.tauri.app/start/prerequisites/)。Windows 使用 MSVC 工具链时，请安装 Visual Studio C++ 生成工具和 Windows SDK。

```sh
git clone https://github.com/Fasels/gitlite.git
cd gitlite
pnpm install --frozen-lockfile
```

在项目根目录按需运行以下命令。

| 命令 | 用途 |
| --- | --- |
| `pnpm dev` | 启动浏览器预览，访问 `http://localhost:1420`。使用演示数据，不操作本地仓库。 |
| `pnpm tauri dev` | 启动桌面开发版，使用本机 Git 和真实仓库。 |
| `pnpm build` | 运行 TypeScript 类型检查并构建前端，产物位于 `dist/`。 |
| `cargo test --locked --manifest-path src-tauri/Cargo.toml --lib` | 在临时仓库中运行 Git 回归测试。 |
| `pnpm tauri build` | 构建桌面应用。当前 Windows 打包目标为 NSIS，默认安装包位于 `src-tauri/target/release/bundle/nsis/`。 |

发布页的单文件便携版另用 NSIS 封装，默认的 Tauri 构建命令只生成安装版。
