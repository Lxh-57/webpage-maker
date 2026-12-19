# 网页工坊（WebCraft）

网页工坊是一款完全离线的 **网页可视化编辑器**：像写文档一样通过点击、输入、拖拽来编辑网页，实时生成并同步标准代码，保存时导出为可直接打开或部署的静态网页文件夹。项目同时提供 **Windows 桌面版** 与 **Android 版**；两端统一使用浅色 Fluent / PowerPoint 风格界面、同一套图标、模板与代码生成规则，并共享标准网页导出格式。

- **开源地址**：<https://github.com/Lxh-57/webpage-maker>
- **许可协议**：MIT（见 [windows/LICENSE](windows/LICENSE) 与 [Android/LICENSE](Android/LICENSE)）

## 版本与发行版

| 平台 | 当前版本 | 安装包 | 系统要求 |
|------|----------|--------|----------|
| Windows 桌面版 | `1.0.0` | `安装包\网页工坊-Setup-1.0.0.exe` | Windows 10 / 11 x64 |
| Android 版 | `1.0.0` | `安装包\网页工坊-Android-1.0.0.apk` | Android 8.0+（API 26+） |

GitHub 发行版：[网页工坊 v1.0.0](https://github.com/Lxh-57/webpage-maker/releases/tag/v1.0.0)，包含：

- `webpage-maker-Setup-1.0.0.exe`（Windows 安装包，约 110.8 MB）
- `webpage-maker-Android-1.0.0.apk`（Android 安装包，约 0.4 MB）

## 功能总览

两平台共享的核心能力：

- 首次启动填写昵称、完成新手引导，并选择 **简约模式** 或 **开发者模式**。
- 欢迎页四张卡片：**新建网页 / 导入网页 / 上次保存 / 套用模板**；6 张内置 SVG 背景、自定义背景与模糊度设置。
- 6 套原创模板：个人作品集、产品落地页、个人主页、博客、简历、活动页。
- 所见即所得的画布编辑：
  - 单击选中元素，再次点按/双击（或 `Enter`、`F2`）原位编辑文字；
  - 选中元素后拖动左上角手柄调整顺序，支持嵌套容器与网格布局；
  - 插入标题、正文、图片、按钮、链接、列表、容器、引用、分割线，以及开发者模式的原始 HTML 片段；
  - 样式：加粗、斜体、下划线、字号、文字色、背景色、对齐、圆角、内边距、宽度；
  - 元素：上移、下移、复制、删除、重置行内样式；
  - 页面设置：背景色、文字颜色、主题强调色、字体、内容最大宽度、内边距；
  - 撤销 / 重做、图片自动复制到项目 `assets/`。
- 属性面板：文字内容、链接地址、图片地址与替代文字、按钮类型、提示文字，以及字号、颜色、对齐、圆角、边距、宽高等行内样式；开发者模式支持 `id`、`class`、行内 `style` 与自定义属性。
- 开发者模式源码面板：HTML / CSS / JS 三个 CodeMirror 5 标签页，编辑后自动应用并回写画布；HTML 修改会解析 `<title>` 与 `<body>`，CSS 修改实时应用，JS 修改保存到 `script.js`。
- 保存导出为标准网页文件夹：

```
项目文件夹/
├── index.html   # 标准 HTML5 文档，语义化缩进，图片使用相对路径
├── styles.css   # wf 标记的基座样式 + 自定义样式
├── script.js    # 交互脚本
└── assets/      # 插入的图片等资源
```

## Windows 桌面版

### 1.0.0 统一界面与图标

- Windows 与 Android 统一为 PowerPoint 风格的浅色 Fluent 界面：浅灰标题栏、平面功能区、欢迎页背景预览卡片、页面缩略图（宽屏）、灰色画布与属性/任务窗格；设置、模板、新手引导、关于和页面设置等弹窗使用一致的控件样式。
- 去掉原深色渐变、玻璃拟态卡片与紫蓝发光配色；默认新网页的强调色改为 Office 橙，编辑选区、拖拽手柄与画布配色同步更新。
- 两个平台统一使用「珊瑚橙圆角底板 + 白色折角纸页 + 铅笔」新图标，不含字母；Windows 应用/安装程序、Android 自适应启动图标、启动页与渲染层 Logo 均已更新。
- Android 版同步获得主题背景预览、页面缩略图、关于页 Logo 与页面设置默认值；代码生成器与 6 套模板的按钮阴影、强调色和 Windows 端保持一致。
- Android 端针对不同屏幕比例与字号设置重新实现响应式布局：手机、竖屏平板与矮屏横屏使用紧凑布局，宽屏平板/横屏使用与 Windows 相同的桌面式布局；详见 [Android 版 · 界面与响应式布局](#界面与响应式布局)。

### 编辑体验

- 顶部工具栏按 **文件 / 插入 / 样式 / 元素 / 页面** 分类，包含 **简约 / 开发者** 模式切换、实时同步状态与保存按钮。
- 快捷键：`Ctrl+Z` 撤销、`Ctrl+Y` / `Ctrl+Shift+Z` 重做、`Ctrl+D` 复制元素、`Delete` 删除元素、`Ctrl+S` 保存导出、`Alt+↑/↓` 移动元素。
- 开发者模式支持「原始 HTML」插入；脚本、样式、链接、meta 标签会被自动忽略，自定义属性不允许 `on*` 事件属性。
- 保存后顶部、状态栏和「上次保存」卡片会更新；再次打开项目时恢复标题、页面设置与代码。

### 目录结构

```
源代码/
├── README.md
├── windows/                     # Windows 桌面版（Electron）
│   ├── main/                    # 主进程（Node 后端）
│   │   ├── main.js              # 窗口、IPC、对话框、测试钩子
│   │   ├── preload.js           # contextBridge 最小 API
│   │   └── services/
│   │       ├── codegen.js       # HTML 解析/格式化/清洗、CSS 基座、默认 JS
│   │       ├── project.js       # 新建/打开/保存/导入 HTML/图片资产
│   │       ├── settings.js      # settings.json 持久化
│   │       ├── templates.js     # 模板列表
│   │       └── backgrounds.js   # 内置/自定义背景
│   ├── renderer/                # 渲染层（原生 HTML/CSS/ES Modules）
│   │   ├── index.html / styles.css / fluent.css
│   │   ├── app.js               # 启动路由、欢迎页与编辑页衔接
│   │   ├── welcome.js / onboarding.js / modals.js
│   │   ├── editor.js            # 画布选择、编辑、拖拽、属性、历史、同步
│   │   ├── code-panel.js        # CodeMirror 源码面板与回写
│   │   ├── api.js / icons.js
│   │   └── vendor/codemirror/   # 本地化 CodeMirror 5 及模式/插件
│   ├── assets/                  # 图标、6 张背景 SVG、6 套模板
│   ├── tests/                   # node:test 单元测试
│   ├── e2e/run-e2e.js           # Playwright Electron 端到端测试
│   └── build/
│       ├── generate-assets.js   # 生成背景与模板资源
│       ├── make-icon.ps1        # 生成多尺寸 icon.ico / icon.png
│       ├── package.js           # @electron/packager 打包脚本
│       ├── installer.iss        # Inno Setup 安装脚本
│       ├── build-installer.ps1  # 编译安装包脚本
│       └── pin-taskbar.ps1      # 任务栏固定辅助脚本
└── Android/                     # Android 版（原生 Java + WebView）
```

### 依赖与构建环境

Windows 应用与安装包不依赖在线服务或 CDN，可完全离线运行。构建阶段使用的工具与依赖：

| 类别 | 名称与版本 | 用途 |
|------|------------|------|
| 运行时（开发/打包） | Node.js `v26.15.1` win-x64 便携版 | 开发、测试、打包 |
| npm 依赖（生产） | `node-html-parser@9.0.22` | 主进程解析、格式化、清洗 HTML |
| npm 依赖（开发） | `electron@45.8.2` | 桌面运行时 |
| npm 依赖（开发） | `@electron/packager@20.3.1` | 生成免安装应用目录 |
| npm 依赖（开发） | `codemirror@5.65.21` | 开发者模式源码编辑器 |
| npm 依赖（开发） | `playwright-core@1.66.1` | 端到端测试 |
| 打包工具 | Inno Setup `7.1.1` x64 | 编译 EXE 安装包 |

> 依赖版本与下载位置在 `windows/package.json` 与 `windows/package-lock.json` 中锁定。最终安装包已内置 Electron 运行时、应用资源和模板，无需联网安装依赖。

### 构建设置

以下命令在 `windows/` 目录下执行（Node.js 需在 `PATH` 中）：

```powershell
cd windows

# 安装依赖（仅首次）
npm install

# 重新生成背景与模板资源（可选）
npm run assets

# 启动开发版
npm start

# 运行 18 个 node:test 单元测试
npm test

# 运行 Playwright 端到端测试
npm run test:e2e

# 打包应用目录 windows/build/dist/网页工坊-win32-x64
npm run package

# 编译 Inno Setup 安装包（输出到仓库同级 安装包\ 目录）
npm run build:installer

# 单独执行 EXE / APK 自动签名
npm run sign
```

说明：

- `npm run package` 和 `npm run build:installer` 会调用工作区同级的 `签名\自动签名.ps1` 为应用、安装程序写入 Authenticode 签名；若本机没有该目录，可先运行 `node build/package.js` 打包，再运行 `build\build-installer.ps1`（脚本找不到签名脚本时会跳过签名）。
- 该签名脚本同时支持 `-Target Exe`、`-Target Apk` 与 `-Target All`；Android APK 的签名密钥和配置随仓库提供，Windows 代码签名证书位于本地 `签名\` 目录，不纳入公开仓库。
- `npm run build:installer` 默认查找 `C:\Users\lxh\.webcraft-tools\InnoSetup7\ISCC.exe` 及常见安装路径，也可设置环境变量 `INNO_SETUP_ISCC` 指向 `ISCC.exe`。
- 在已打包应用上运行 E2E：设置 `WEBCRAFT_E2E_EXE` 指向 `windows\build\dist\网页工坊-win32-x64\网页工坊.exe`，再执行 `npm run test:e2e`。

### 安装包说明

- 输出位置：工作区同级 `安装包\网页工坊-Setup-1.0.0.exe`。
- **按机器安装**（需要管理员权限），默认安装到 `C:\Program Files\网页工坊`，可自定义安装路径。
- 安装向导为简体中文，可勾选开始菜单快捷方式、桌面快捷方式和固定到任务栏（尽力而为）。
- 安装包内置全部运行时与资源，支持离线安装；用户创建的网页项目文件夹卸载时不会删除。
- 静默安装示例：`网页工坊-Setup-1.0.0.exe /VERYSILENT /SUPPRESSMSGBOXES /NORESTART /TASKS="startmenu,desktopicon,taskbar" /DIR="D:\Test\网页工坊"`。
- 应用与安装程序使用本地自签名代码签名证书；在正式发布场景请替换为受信任的 CA 证书，否则 Windows SmartScreen 可能提示未知发布者。

### 测试

- `npm test`：18 个 `node:test` 单元测试，覆盖代码生成与格式化、CSS 基座与页面设置、设置持久化、项目新建/打开/保存/导入、图片资产、模板与背景服务。
- `npm run test:e2e`：驱动真实 Electron 窗口，覆盖首次启动、引导、欢迎页、新建、画布选择与双击编辑、插入/排序/复制/删除、样式与撤销重做、属性面板、拖拽排序、高级属性、图片插入、HTML/CSS/JS 源码回写、页面设置、保存断言、模板、导入、打开文件夹、上次保存、设置、重看引导、模式切换、关于对话框和二次启动。源码版与打包后的 `网页工坊.exe` 均已通过。
- 安装包由 Inno Setup 7.1.1 成功编译（约 110.8 MB）；如当前终端没有管理员权限，安装/卸载步骤可在管理员终端中按上方静默参数复核。

### 已知限制

- 任务栏固定依赖 Windows Shell 动词 `taskbarpin`，在 Windows 10/11 上可能被忽略，可手动固定。
- 为保持编辑稳定性，画布不会执行用户编写的 `script.js`；脚本会正常保存，并在导出网页于浏览器打开时执行。
- 双击文字原位编辑时，`Enter` 结束编辑而非换行；包含多个块级子元素的容器请在属性面板编辑或双击其中的子元素。
- 原始 HTML 插入会忽略 `<script>`、`<style>`、`<link>`、`<meta>`；自定义属性不允许 `on*` 事件属性。
- 图片插入依赖项目的 `assets/` 目录；在源码中手动改写 `src` 后将不再自动复制外部图片。
- 卸载只清理当前用户的 `%APPDATA%\网页工坊`；多用户环境下其他用户的数据目录需各自清理。

## Android 版

### 改编方式：为什么不用 JNI

桌面版后端是 Electron 主进程中的 Node.js 服务，不是可被 JNI 直接调用的本地库；Electron、Node 原生模块也不适合直接装入 Android WebView。因此 Android 版没有用 JNI 桥接 Electron，而是：

1. **复用渲染层**：桌面版 `renderer/` 的 HTML / CSS / ES Modules / 本地 CodeMirror 5 经过移动端布局适配后，放入 Android WebView 的 `assets/www/`。
2. **重写 Android 原生外壳**：用 Java 实现 Activity、WebView、文件选择器、设置持久化、项目存储、模板/背景读取和导出逻辑（`AndroidBridge` 及同包服务类）。
3. **重新编译代码生成器**：把桌面版 `windows/main/services/codegen.js` 用 esbuild 打包成浏览器可用的 `assets/www/vendor/codegen.browser.js`，在 WebView 内完成 HTML 解析、清洗、格式化和 CSS/JS 生成，保持与桌面版一致的生成规则。
4. **JS ↔ 原生桥**：`assets/www/bridge.js` 提供与桌面 preload 同名的 `window.webcraft` API；同步文件操作走 `@JavascriptInterface`，文件选择器使用异步回调。

APK 约 0.4 MB，不包含额外运行时，完全离线；无需在 Android 上引入 Node 或 Chromium 之外的运行时。

### 界面与响应式布局

Android 版直接复用 Windows 的 `styles.css` + `fluent.css`，因此配色、控件、图标、主题背景卡片、模板与引导样式与桌面端一致；`android.css` 只负责触控热区、移动端排版与抽屉面板。视口分类由 `android-layout.js` 在首帧前完成，并在旋转、分屏、折叠屏展开与软键盘变化时更新：

- **紧凑布局**：视口宽度 ≤ 960 CSS px，或横屏且高度 ≤ 540 CSS px（手机、竖屏平板、矮屏横屏、分屏窗口）。欢迎页使用底部导航与 2 列/自适应卡片；编辑页使用两行标题栏、横向紧凑功能区与底部属性/源码抽屉；横屏时抽屉改为右侧滑入、功能区隐藏分组标题以保留画布高度。
- **桌面式布局**：宽度 > 960 CSS px 且不满足矮屏条件（横屏平板、大屏设备）。沿用 Windows 的左侧导航、欢迎页分栏、页面缩略图、常驻右侧面板与同步状态，最大化利用横向空间。
- **字号与图标防重叠**：`html` 关闭 WebView 自动文字放大（`text-size-adjust: 100%`）；标题栏、模式切换、工具栏、底部导航与卡片均使用 `minmax(0, 1fr)` 弹性列、独立图标列与可换行标签，取消会互相挤压的固定行高；弹窗与抽屉用 `dvh` 限制高度并允许内部滚动。窄屏下隐藏次要文字（如保存按钮文字、路径），但保留图标与 `title`/无障碍名称。
- **安全区与触控**：底部导航、面板与弹窗底部使用 `env(safe-area-inset-*)`，触控目标保持 ≥ 44 px 的重叠安全余量；Android 系统状态栏/导航栏改为与 Fluent 浅色界面一致的深色图标。

### 功能与 Android 适配

保留桌面版能力：首次启动引导、欢迎页、四张功能卡片、6 张背景与自定义背景、6 套模板、所见即所得编辑、样式工具、属性/高级属性、开发者模式 HTML/CSS/JS 源码面板、页面设置、模板、导入、上次保存、设置与标准网页导出。

| 桌面版 | Android 版 |
|--------|-------------|
| 选择本地项目文件夹 | 项目保存在应用工作区；「打开已有项目」列出工作区项目，也可通过系统文件夹选择器**导入整个项目文件夹**（保留 CSS / JS / 图片等相对资源） |
| 资源管理器打开项目文件夹 | 「导出位置」提示导出路径；保存时自动导出到 `下载/WebCraft/<项目文件夹>` |
| 鼠标拖动调顺序 / 拖拽插入 | 点选元素后拖动左上角手柄；工具栏点按插入；已适配触控事件 |
| `Ctrl+S` 等快捷键 | 外接键盘仍可使用，同时所有操作都有触屏按钮 |
| 桌面固定宽度布局 | 手机/竖屏平板使用底部导航、两行标题栏与底部抽屉；横屏与宽屏平板切换为紧凑横屏或桌面式布局（含页面缩略图与常驻面板） |
| 桌面目录对话框 | Android Storage Access Framework（SAF）选择 HTML、图片或整个项目文件夹 |

### 数据与存储

- 应用设置、自定义背景和项目工作区保存在应用内部目录 `filesDir/webcraft`；卸载应用会清理该目录。
- 每次保存都会同步导出到用户可见位置：
  - Android 10+：通过 MediaStore 写入 `下载/WebCraft/<项目文件夹>/`，无需存储权限；
  - Android 8.0–9：写入应用外部文件目录 `.../Android/data/com.webcraft.app/files/Download/WebCraft/<项目文件夹>/`，同样不需要存储权限。
- 不申请 `INTERNET`、存储、相机、麦克风等权限；用户自行复制出去的项目文件夹不会被卸载删除。

### 目录结构

```
Android/
├── app/
│   ├── build.gradle
│   └── src/main/
│       ├── AndroidManifest.xml
│       ├── java/com/webcraft/app/
│       │   ├── MainActivity.java           # WebView 容器、返回键、生命周期
│       │   ├── AndroidBridge.java          # JS ↔ 原生桥与文件选择器回调
│       │   ├── AppSettings.java            # settings.json / 最近项目
│       │   ├── ProjectStore.java           # 项目新建/打开/保存/导入/图片资产
│       │   ├── ExportManager.java          # 导出到下载目录
│       │   ├── TemplateCatalog.java        # 内置模板读取
│       │   ├── BackgroundStore.java        # 内置/自定义背景
│       │   ├── WebcraftWebViewClient.java  # 虚拟 HTTPS 本地资源服务
│       │   ├── AssetServer.java            # 虚拟域名与 URL 构造
│       │   └── FileUtil.java               # 文件、命名、MIME 工具
│       ├── res/                            # 图标、启动页、主题、字符串
│       └── assets/
│           ├── www/                        # 移动端渲染层（含 fluent.css、android.css、android-layout.js、bridge.js、icon.png）
│           ├── backgrounds/                # 6 张内置 SVG 背景
│           └── templates/                  # 6 套模板
├── keystore/webcraft-release.jks           # 本地发布签名密钥
├── keystore.properties                     # 签名配置
├── build.gradle / settings.gradle / gradle.properties
├── gradlew / gradlew.bat / gradle/wrapper/
└── LICENSE
```

关键文件：

- `app/src/main/assets/www/bridge.js`：桌面 `window.webcraft` API 的 Android 实现。
- `app/src/main/assets/www/vendor/codegen.browser.js`：由 `windows/main/services/codegen.js` 打包而来，请勿手工修改；桌面版 codegen 更新后重新生成。
- `app/src/main/assets/www/fluent.css`：与 Windows 共用的 Fluent / Office 主题，Android 端保持同步。
- `app/src/main/assets/www/android.css`：紧凑布局、触控热区、抽屉面板、安全区与弹窗适配。
- `app/src/main/assets/www/android-layout.js`：根据宽度/高度/横竖屏切换 `.wf-compact` 与 `.wf-compact-landscape`。
- `app/src/main/assets/www/icon.png`：与 Windows 一致的新图标；Android 启动图标由 `res/mipmap-*` 与 `res/drawable-xxxhdpi/ic_launcher_foreground.png` 提供。

### 构建

已验证环境：

| 工具 | 版本 |
|------|------|
| JDK | Zulu 17.0.13（JDK 17 即可） |
| Gradle | 8.11.1（项目内含 wrapper） |
| Android Gradle Plugin | 8.7.3 |
| Android SDK Platform | 35 |
| Android SDK Build-Tools | 35.0.1 |

在 Windows 下：

```powershell
# 设置 JDK 17 与 Android SDK（platform 35、build-tools 35.0.1 已安装）
$env:JAVA_HOME = 'C:\path\to\jdk-17'
$env:ANDROID_HOME = 'C:\path\to\Android\Sdk'

cd Android
.\gradlew.bat :app:assembleRelease
```

产物：`Android/app/build/outputs/apk/release/app-release.apk`。`signingConfigs.release` 会读取 `keystore.properties` 自动签名；发布到 `安装包` 目录后也可运行统一签名脚本：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File '..\签名\自动签名.ps1' -Target Apk
```

说明：

- 项目位于中文路径时，`gradle.properties` 已设置 `android.overridePathCheck=true`；这是 AGP 允许非 ASCII 项目路径的官方开关。
- Gradle wrapper 的 `validateDistributionUrl=false` 用于在生成 wrapper 时跳过网络校验；正常构建时会下载 Gradle 8.11.1。如果访问 `services.gradle.org` 较慢，可将 `gradle/wrapper/gradle-wrapper.properties` 中的 `distributionUrl` 换成可用镜像。
- `keystore.properties` 与 `keystore/webcraft-release.jks` 是随仓库提供的本地签名材料，仅用于本次交付的 APK 签名；正式上架应用商店前请替换为自己的发布密钥并妥善保管，口令见 `keystore.properties`。
- 渲染层依赖较新的 Android System WebView，建议 Chromium 80 以上；过于陈旧的 WebView 可能导致界面无法正常加载。

### 测试与验证

- 1.0.0 APK 使用 JDK 17 与 Android SDK Build-Tools 35.0.1 的 `aapt2` → `javac` → `d8` → `zipalign` → `apksigner` 工具链构建并签名；仓库同时保留 Gradle 8.11.1 / AGP 8.7.3 的构建配置。
- APK 通过 `apksigner verify`（v2 / v3 签名）与 `aapt2 dump badging`：`versionCode=3`、`versionName=1.0.0`、`minSdk=26`、`targetSdk=34`，无危险权限。
- 用 Chromium 内核渲染 Android 渲染层并挂载 mock 原生桥，在 280×640、320×568、390×844、480×320、600×960、740×360、800×1280、900×700、1024×600、1024×768、1280×720、1366×768 视口以及 1.35× / 1.6× 文字缩放模拟下完成布局回归：无横向页面溢出，工具栏、底部导航、标题栏与卡片中的图标与文字不重叠；首次引导、设置、模板、项目列表、新建/保存/返回、属性与源码面板链路通过。
- 使用 mock 原生层对浏览器版 codegen 与 `bridge.js` 进行了空白项目、模板项目、导入 HTML、实时生成、保存导出链路测试；渲染层模块通过 esbuild 语法/导入检查。
- 当前构建环境没有可用的 Android 真机或模拟器，未做真机启动截图验证；建议首次安装后走一遍「首次引导 → 新建 → 编辑 → 保存 → 文件管理器打开 `下载/WebCraft`」流程。

### 已知限制（Android 特有）

- **单个 HTML 文件导入**：单个文件选择器只授予该文件本身读取权限，无法读取同目录 CSS / JS / 图片。因此「导入网页」只自动带入内联 `<style>` / `<script>` 和远程 CSS `@import`，并提示使用「从文件夹导入项目」以完整保留本地资源。
- **文件夹导入要求根目录存在 `index.html`**；导入时保留原始文件名与相对目录结构（重名时追加序号）。
- **无 INTERNET 权限**：远程图片、远程 CSS / JS 不会在编辑器画布中联网加载，但会保留在导出文件中，导出后用浏览器打开可加载。
- **不执行画布中的 `script.js`**（沿用桌面版限制；脚本会正常保存并在导出网页运行时生效）；画布内链接不会跳转。
- 卸载会删除应用工作区（未另外复制出去的项目）；导出在 `下载/WebCraft` 中的文件不会被卸载删除。
- 重复保存会覆盖 `下载/WebCraft/<项目文件夹>` 中的同名文件；从项目中删除的旧 assets 可能仍留在导出目录（不影响当前网页，但可能占用空间）。在 Android 10+ 上，若旧导出文件不是当前安装创建的，系统可能无法覆盖，建议先清理旧目录。
- 触屏上从工具栏拖拽插入不生效；点击工具按钮会在末尾或选中元素后插入，选中元素后可拖动手柄排序。
- 手机窄屏下源码编辑区域有限，大量手写代码建议横屏、使用平板或外接键盘。
- Android 8.0–9 的导出位置在应用专属外部目录中，路径较深；Android 10+ 直接进入公共下载目录。
- 不支持桌面版的 Windows 任务栏固定、开始菜单与资源管理器集成功能；模板和背景来自桌面版资源，应用内修改项目只写入用户工作区，不会回写 APK 内资源。

## 后续可改进

- 将 Android 文件夹导入界面改造成可选择根目录或自动识别子目录中的 `index.html`。
- Android 导出时清理已从项目删除的旧资源文件。
- 增加项目重命名、删除、搜索与自动保存。
- 在 Android 真机或模拟器上补做端到端 UI 测试与截图回归。
- 补充 Windows 安装/卸载步骤在管理员终端中的自动化验证。

## 签名与发布说明

- 当前 GitHub 发行版由上述两个安装包组成；发布前已核对本地文件与发行版附件的 SHA-256。
- 代码签名用于标识来源，不代表已通过应用商店审核。Windows 自签名证书未加入系统受信任根，SmartScreen 可能提示「未知发布者」；Android 密钥为本项目发布密钥，正式分发前建议替换。
- 构建产物、依赖目录和本地签名材料不纳入 Git 跟踪；仓库只保存源代码、资源、测试与构建脚本。
