# 网页工坊（WebCraft）

网页工坊是一款面向 Windows 10 及以上的 **网页可视化编辑器**：像写文档一样通过点击、输入、拖拽来编辑网页，后端实时生成并同步标准代码，保存时导出为可直接打开的标准网页文件夹。

- **0.2.1 界面更新**：改用 PowerPoint 风格的浅色 Fluent 界面——浅灰标题栏、平面功能区、左侧页面缩略图、画布和右侧任务窗格；去掉原深色渐变、玻璃拟态与发光紫蓝配色。应用/安装程序图标改为无字母的「纸页 + 铅笔」简洁图标。
- 应用名称：**网页工坊**（`网页工坊.exe`）
- 版本：`0.2.1`
- 安装包：`D:\编程项目\网页生成器\安装包\网页工坊-Setup-0.2.1.exe`
- 源码目录：`D:\编程项目\网页生成器\源代码\`

## 一、功能概览

### 欢迎页
- 顶部问候语随系统时间变化：`Hi，早上/中午/晚上好，{昵称}`。
- 下方四等分卡片：**新建网页 / 导入网页 / 上次保存 / 套用模板**（无保存记录时「上次保存」禁用）。
- 最左侧竖向工具栏：背景设置、设置、新手引导、关于。
- 底部虚线拖放区：可拖入已有项目文件夹或 `.html` 网页文件；点击虚线框通过资源管理器选择文件夹（已有 `index.html` 则打开，空文件夹则初始化为新项目）。
- 欢迎页背景：6 张内置 SVG 底图 + 自定义上传图片，支持模糊度滑杆（0–24px），全部持久化。

### 首次启动流程
1. 强制填写昵称（1–20 字，不可跳过，后续可在设置中修改）。
2. 新手引导：可跳过，或进入详细引导；引导前先选择 **简约模式 / 开发者模式**，再分步了解核心功能。
3. 完成后进入欢迎页；后续启动直接进入欢迎页。

### 编辑页（WYSIWYG）
- 顶部工具栏按分类排列：**文件 / 插入 / 样式 / 元素 / 页面**。
- 预览画布直接渲染网页：
  - 单击选中元素，再次单击/双击（或 Enter、F2）直接编辑文字；
  - 选中元素左上角出现拖拽手柄，可拖拽调整元素顺序（支持嵌套容器与网格布局）；
  - 工具栏插入：标题、正文、图片、按钮、链接、列表、容器、引用、分割线（图片自动复制到项目 `assets/`）；
  - 样式：加粗、斜体、下划线、字号、文字色、背景色、对齐、圆角、内边距、宽度；
  - 元素：上移、下移、复制、删除、重置行内样式；
  - 页面：页面设置（背景色、文字颜色、主题强调色、字体、内容最大宽度、内边距）；
  - 撤销 / 重做（Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z）、复制（Ctrl+D）、删除（Delete）、保存（Ctrl+S）、Alt+↑/↓ 移动元素。
- 右侧「属性」面板：文字内容、链接地址、图片地址与替代文字、按钮类型、提示文字，以及字号、对齐、颜色、圆角、边距、宽高等行内样式。

### 开发者模式
- 与编辑页布局一致，右侧停靠源码面板，提供 **HTML / CSS / JS / 属性** 四个标签页（CodeMirror 5 本地语法高亮，可拖动边缘调整面板宽度）。
- 画布每次增删改都会经 IPC 发送给 Electron 主进程（Node 后端），后端清洗编辑器属性并格式化 HTML，实时回传 `index.html` / `styles.css` / `script.js`；顶部实时显示「正在生成代码… / 已实时同步」。
- 直接编辑源码并回写画布：HTML 修改自动解析 `<title>` 与 `<body>` 应用到画布；CSS 修改实时应用到预览；JS 修改保存到 `script.js`。防抖 500ms，或点击「立即应用」/ Ctrl+S。
- 属性面板新增「高级属性（开发者模式）」：`id`、`class`、行内 `style` 文本、自定义属性增删。
- 插入菜单提供「原始 HTML」片段插入（脚本标签会被忽略）。
- 简约 / 开发者模式可随时在编辑页顶部切换，默认模式同步到设置中。

### 保存与导出
点击「保存导出」（或 Ctrl+S）后，主进程把结果写入项目文件夹：

```
项目文件夹/
├── index.html   # 标准 HTML5 文档，语义化缩进，图片使用相对路径
├── styles.css   # wf 标记的基座样式 + 自定义样式
├── script.js    # 交互脚本
└── assets/      # 插入的图片等资源
```

## 二、目录结构

```
源代码/
├── main/                    # Electron 主进程（Node 后端）
│   ├── main.js              # 窗口、菜单、IPC、对话框、测试钩子
│   ├── preload.js           # contextBridge 最小 API
│   └── services/
│       ├── codegen.js       # 代码生成：HTML 解析/格式化/清洗、CSS 基座、默认 JS
│       ├── project.js       # 新建/打开/保存/导入 HTML/图片资产
│       ├── settings.js      # settings.json 持久化（昵称、引导、背景、最近项目）
│       ├── templates.js     # 模板列表
│       └── backgrounds.js   # 内置背景列表与自定义背景存储
├── renderer/                # 渲染层（原生 HTML/CSS/ES Modules，无构建步骤）
│   ├── index.html / styles.css / fluent.css
│   ├── app.js               # 启动路由、首次引导、欢迎页与编辑页衔接
│   ├── welcome.js / onboarding.js / modals.js
│   ├── editor.js            # 画布选择/编辑/拖拽、属性面板、历史、同步、保存
│   ├── code-panel.js        # CodeMirror 源码面板与回写
│   ├── api.js / icons.js
│   └── vendor/codemirror/   # 本地化的 CodeMirror 5 及模式/插件
├── assets/                  # 应用图标、6 张背景 SVG、6 套原创模板
├── tests/                   # node:test 单元测试
├── e2e/run-e2e.js           # Playwright Electron 端到端测试
├── build/
│   ├── generate-assets.js   # 生成背景与模板文件
│   ├── make-icon.ps1        # 生成多尺寸 icon.ico / icon.png
│   ├── package.js           # @electron/packager 打包脚本
│   ├── installer.iss        # Inno Setup 安装脚本
│   ├── build-installer.ps1  # 编译安装包脚本
│   └── pin-taskbar.ps1      # 任务栏固定/取消固定辅助脚本（尽力而为）
└── README.md
```

## 三、下载与依赖清单（均已明确告知）

应用和安装包 **不依赖任何在线服务或 CDN**，可完全脱网运行与安装。构建过程中下载了以下工具与插件：

| 类别 | 名称与版本 | 下载来源 | 用途 / 位置 |
|------|------------|----------|-------------|
| 运行时（构建用） | Node.js `v26.15.1` LTS win-x64 便携版 | `https://cdn.npmmirror.com/binaries/node/v26.15.1/node-v26.15.1-win-x64.zip`（官方为 nodejs.org） | 开发、测试、打包；解压到 `C:\Users\lxh\.webcraft-tools\node-v26.15.1-win-x64`，**不进入**最终安装包 |
| npm 依赖（生产） | `node-html-parser@9.0.22` | `https://registry.npmmirror.com` | 主进程解析/格式化/清洗 HTML，已随应用打包 |
| npm 依赖（开发） | `electron@45.8.2` | npm 包 + Electron 二进制 `https://npmmirror.com/mirrors/electron/45.8.2/electron-v45.8.2-win32-x64.zip` | 桌面运行时；构建时由 @electron/packager 复制进应用 |
| npm 依赖（开发） | `@electron/packager@20.3.1` | `https://registry.npmmirror.com` | 生成免安装应用目录 `build/dist/网页工坊-win32-x64` |
| npm 依赖（开发） | `codemirror@5.65.21` | `https://registry.npmmirror.com` | 开发者模式源码编辑器；必要文件已复制到 `renderer/vendor/codemirror/` |
| npm 依赖（开发） | `playwright-core@1.66.1` | `https://registry.npmmirror.com` | 仅用于端到端测试，驱动 Electron / 打包后的应用 |
| 打包工具 | Inno Setup `7.1.1` x64（含简体中文语言文件 `ChineseSimplified.isl`） | `https://github.com/jrsoftware/issrc/releases/download/is-7_1_1/innosetup-7.1.1-x64.exe` | 编译 EXE 安装包；静默安装到 `C:\Users\lxh\.webcraft-tools\InnoSetup7` |

> 说明：以上下载均发生在开发/构建阶段。最终安装包已内置 Electron 运行时、`node-html-parser` 及其依赖、应用资源与模板，安装与运行过程无需联网。

## 四、开发与构建

> 本机 Node.js 为便携版，未加入系统 PATH，构建前请先添加：
> `$env:Path = 'C:\Users\lxh\.webcraft-tools\node-v26.15.1-win-x64;' + $env:Path`

```powershell
# 安装依赖（仅首次）
npm install

# 重新生成背景与模板资源（可选，已提交生成结果）
npm run assets

# 启动开发版
npm start

# 运行单元测试（node:test）
npm test

# 运行端到端测试（Playwright 驱动 Electron）
npm run test:e2e

# 打包应用目录（build/dist/网页工坊-win32-x64）
npm run package

# 编译 Inno Setup 安装包（输出到 ..\安装包\网页工坊-Setup-0.2.1.exe）
npm run build:installer # 或 powershell -NoProfile -ExecutionPolicy Bypass -File build\build-installer.ps1

# 单独对 EXE / APK 执行自动签名（默认密码 Lxh20260711）
npm run sign # 等价于 powershell -NoProfile -ExecutionPolicy Bypass -File ..\..\签名\自动签名.ps1
```

- `npm run package` 与 `npm run build:installer` 完成后会自动调用 `签名\自动签名.ps1` 为应用 exe 与安装程序 exe 写入 Authenticode 签名。
- `签名\自动签名.ps1` 同时支持 `-Target Exe`、`-Target Apk` 与 `-Target All`（默认），签名密码默认 `Lxh20260711`；首次运行会生成自签名代码签名证书 `签名\webcraft-codesign.pfx`。
- `npm run build:installer` 默认查找 `C:\Users\lxh\.webcraft-tools\InnoSetup7\ISCC.exe` 及常见安装路径；也可设置环境变量 `INNO_SETUP_ISCC` 指向 `ISCC.exe`。
- 针对已打包应用运行同一套端到端测试：
  `$env:WEBCRAFT_E2E_EXE = 'D:\编程项目\网页生成器\源代码\build\dist\网页工坊-win32-x64\网页工坊.exe'; npm run test:e2e`

## 五、安装包说明

- 输出文件：`D:\编程项目\网页生成器\安装包\网页工坊-Setup-0.2.1.exe`
- 安装范围：**按机器安装**（`PrivilegesRequired=admin`，需要管理员权限），默认安装到 `{autopf}\网页工坊`（即 `C:\Program Files\网页工坊`），向导中可自定义安装路径。
- 安装向导为简体中文，提供「附加任务」勾选项：
  - 在开始菜单中创建快捷方式（默认勾选）
  - 创建桌面快捷方式（默认勾选）
  - 固定到任务栏（按 Windows 标准 Shell 固定方式调用，Windows 10/11 可能忽略，属于**尽力而为**）
- 离线安装：所有文件与运行时均包含在安装包内。
- 卸载清理：
  - 安装目录 `{app}`（含应用文件与任务栏辅助脚本）
  - 用户数据目录 `%APPDATA%\网页工坊`（设置、最近项目、自定义背景、Chromium 缓存）
  - 开始菜单快捷方式、桌面快捷方式、卸载项（Inno 自动处理）
  - 任务栏固定快捷方式（卸载时调用 `pin-taskbar.ps1 -Action unpin` 并清理指向本程序的任务栏快捷方式）
  - 注册表卸载信息由 Inno 自动写入并移除；应用运行期间不写其他注册表项
- 静默参数（供管理员验证）：
  - 安装：`网页工坊-Setup-0.2.1.exe /VERYSILENT /SUPPRESSMSGBOXES /NORESTART /TASKS="startmenu,desktopicon,taskbar" /DIR="D:\Test\网页工坊"`
  - 卸载：`"D:\Test\网页工坊\unins000.exe" /VERYSILENT /SUPPRESSMSGBOXES /NORESTART`
- 注意：用户自己创建的网页项目文件夹属于用户文档，**卸载时不会删除**。

## 六、测试与验证

- `npm test`：18 个 `node:test` 单元测试，覆盖代码生成与格式化、CSS 基座标记与页面设置更新、设置持久化、项目新建/打开/保存/图片资产/HTML 导入、模板与背景服务。
- `npm run test:e2e`：Playwright 驱动真实 Electron 窗口，覆盖首次启动（强制昵称、跳过按钮、引导与模式选择）、欢迎页、新建网页、画布选择与双击编辑、插入/排序/复制/删除、样式与撤销重做、属性面板、拖拽手柄排序、开发者高级属性、图片插入、源码 CSS/JS/HTML 编辑回写、页面设置、保存导出文件断言、模板套用、导入 HTML、虚线框打开文件夹、上次保存、设置（昵称/背景/模糊度/上传自定义背景）、重新观看引导、模式切换、关于对话框，以及二次启动直接进入欢迎页。同一套 E2E 也已在打包后的 `网页工坊.exe` 上通过。
- 安装/卸载验证：安装包由 Inno Setup 7.1.1 成功编译（约 110.8 MB）。构建环境当前进程 **没有管理员权限**，无法在不弹 UAC 的情况下完成按机器静默安装/卸载实测，因此安装/卸载步骤建议由管理员在目标机器上按上方静默参数复核。

## 七、已知限制与说明

- 任务栏固定依赖 Windows Shell 动词 `taskbarpin`，Windows 10/11 对程序化固定有限制，可能不生效或需用户手动固定；取消固定会清理指向本程序的已固定快捷方式。
- 编辑画布为保持编辑稳定性不会执行用户编写的 `script.js`（JS 会正常保存并随导出网页在浏览器中运行）。
- 双击文字进行原位编辑时，Enter 会结束编辑而非换行；包含多个块级子元素的容器请在属性面板或双击其中的子元素编辑。
- 开发者模式的「原始 HTML」插入会忽略 `<script>/<style>/<link>/<meta>`，自定义属性不允许 `on*` 事件处理属性。
- 图片插入依赖项目的 `assets/` 目录；若用户在源码中手动改写 `src`，将不再自动复制外部图片。
- 卸载清理的是当前卸载用户的 `%APPDATA%\网页工坊`；若多个 Windows 用户使用同一台电脑，其他用户的数据目录需各自清理。
- 安装包使用本地自签名代码签名证书签名（密码 `Lxh20260711`）；未将该证书加入系统受信任根，Windows SmartScreen 仍可能提示未知发布者，正式发布请替换为受信任 CA 证书。
