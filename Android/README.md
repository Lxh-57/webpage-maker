# 网页工坊 Android 版

把 Windows 桌面版「网页工坊」改编为原生 Android 应用：保留桌面版的网页编辑器、实时源码同步、模板、背景、设置与标准网页导出能力，并针对触屏与 Android 存储模型重做了外壳和项目流。

- **应用名称**：网页工坊
- **包名**：`com.webcraft.app`
- **版本**：`0.2.0`
- **最低系统**：Android 8.0（API 26）
- **目标 SDK**：34（compileSdk 35）
- **APK**：`D:\编程项目\网页生成器\安装包\网页工坊-Android-0.2.0.apk`
- **许可**：MIT（见 [LICENSE](LICENSE)）

## 一、改编方式：为什么不用 JNI

桌面版的后端是 Electron 主进程里的 Node.js 服务（`main/services/*.js`），不是可被 JNI 直接调用的本地库；Electron、Node 原生模块也不适合直接装进 Android WebView。因此这里没有采用 JNI 去桥接 Electron，而是：

1. **复用渲染层**：桌面版的 `renderer/`（HTML / CSS / ES Modules / 本地 CodeMirror 5）经过移动端界面重排后，作为 Android WebView 的 UI 资源。
2. **重写 Android 原生外壳**：用 Java 实现 Activity、WebView、文件选择器、设置持久化、项目存储、模板/背景读取和导出逻辑（`AndroidBridge` 及同包服务类）。
3. **重新编译代码生成器**：桌面版的 `main/services/codegen.js` 用 esbuild 打包成浏览器可用的 `assets/www/vendor/codegen.browser.js`，在渲染层内实时完成 HTML 解析/清洗/格式化、CSS 基座样式与 JS 生成。这样导出的文件与桌面版保持同一套生成逻辑和格式。
4. **JS ↔ 原生桥**：`assets/www/bridge.js` 提供与桌面 preload 同名的 `window.webcraft` API；同步文件操作走 `@JavascriptInterface`，文件选择器使用异步回调。渲染层原本的 `app.js` / `editor.js` 只需很少改动。

这样做的结果是 APK 很小（约 0.4 MB 安装包，不含额外运行时依赖），完全离线，启动快，也不需要在 Android 上塞入 Node 或 Chromium 之外的运行时。

## 二、功能对照

保留的桌面版能力：

- 首次启动强制昵称、新手引导、简约模式 / 开发者模式选择。
- 欢迎页四张卡片：新建网页、导入网页、上次保存、套用模板；6 张内置背景 + 自定义背景 + 模糊度。
- 6 套原创模板，一键套用后继续编辑。
- 所见即所得的画布编辑：点选元素、再次点按文字进入原位编辑、选中手柄拖拽排序、工具栏插入标题/正文/图片/按钮/链接/列表/容器/引用/分割线/原始 HTML（开发者模式）。
- 样式工具：加粗、斜体、下划线、字号、文字色、背景色、对齐、圆角、内边距、宽度；元素上移/下移/复制/删除/重置样式；撤销/重做。
- 右侧（手机上为底部抽屉）属性面板：文字、链接、图片替代文字、按钮类型、行内样式、高级属性（id / class / style / 自定义属性）。
- 开发者模式源码面板：HTML / CSS / JS 三个 CodeMirror 5 标签页，编辑后自动应用，支持「立即应用」。
- 页面设置：背景色、文字色、主题强调色、字体、内容最大宽度、内边距。
- 保存并导出标准网页：`index.html` / `styles.css` / `script.js` / `assets/`。
- 设置、重看引导、关于、最近项目、「上次保存」。

Android 端适配：

| 桌面版 | Android 版 |
|--------|-------------|
| 选择本地项目文件夹 | 项目保存在应用工作区；「打开已有项目」列出工作区项目，也可通过系统文件夹选择器**导入整个项目文件夹**（保留 CSS / JS / 图片等相对资源） |
| 资源管理器打开项目文件夹 | 「导出位置」提示导出路径；保存时自动导出到 `下载/WebCraft/<项目文件夹>` |
| 鼠标拖动调顺序 / 拖拽插入 | 点选元素后拖动左上角手柄；工具栏点按插入；移动端触控事件已适配 |
| Ctrl+S / Ctrl+Z 等快捷键 | 仍支持外接键盘，同时所有操作都有触屏按钮 |
| 桌面固定宽度布局 | 手机竖屏重新排版：顶部两行工具区、底部属性/源码抽屉、全宽画布；平板/横屏保持可用布局 |
| 桌面目录对话框 | Android Storage Access Framework（SAF）选择 HTML、图片或整个项目文件夹 |

## 三、数据与存储

- 应用设置、自定义背景、项目工作区保存在应用内部目录（`filesDir/webcraft`）。卸载应用会清理该目录。
- **每次保存**都会同时把项目的标准网页文件导出到用户可见位置：
  - Android 10+：通过 MediaStore 写入 `下载/WebCraft/<项目文件夹>/`（MediaStore Downloads），无需存储权限。
  - Android 8.0–9：写入应用外部文件目录 `.../Android/data/com.webcraft.app/files/Download/WebCraft/<项目文件夹>/`，也不需要存储权限。
- 不需要也不申请 `INTERNET`、存储、相机、麦克风等任何权限。
- 用户自行复制出去的项目文件夹不会被应用卸载删除。

## 四、目录结构

```
Android/
├── app/
│   ├── build.gradle
│   └── src/main/
│       ├── AndroidManifest.xml
│       ├── java/com/webcraft/app/
│       │   ├── MainActivity.java           # WebView 容器、返回键、生命周期
│       │   ├── AndroidBridge.java         # JS ↔ 原生桥与文件选择器回调
│       │   ├── AppSettings.java           # settings.json / 最近项目
│       │   ├── ProjectStore.java          # 项目新建/打开/保存/导入/图片资产
│       │   ├── ExportManager.java         # 导出到下载目录
│       │   ├── TemplateCatalog.java       # 内置模板读取
│       │   ├── BackgroundStore.java       # 内置/自定义背景
│       │   ├── WebcraftWebViewClient.java # 虚拟 HTTPS 本地资源服务
│       │   ├── AssetServer.java           # 虚拟域名与 URL 构造
│       │   └── FileUtil.java              # 文件、命名、MIME 工具
│       ├── res/                           # 图标、启动页、主题、字符串
│       └── assets/
│           ├── www/                       # 移动端渲染层（原 renderer + android.css + bridge.js）
│           ├── backgrounds/               # 6 张内置 SVG 背景
│           └── templates/                 # 6 套模板
├── keystore/webcraft-release.jks          # 本地发布签名密钥
├── keystore.properties                    # 签名配置
├── build.gradle / settings.gradle / gradle.properties
├── gradlew / gradlew.bat / gradle/wrapper/
├── LICENSE
└── README.md
```

关键文件：

- `assets/www/bridge.js`：桌面 `window.webcraft` API 的 Android 实现。
- `assets/www/vendor/codegen.browser.js`：由 `源代码/windows/main/services/codegen.js` 打包而来，请勿手工修改；桌面版 codegen 更新后重新生成即可。
- `assets/www/android.css`：移动端布局、抽屉面板、触控热区、弹窗适配。

## 五、构建

已验证环境：

| 工具 | 版本 |
|------|------|
| JDK | Zulu 17.0.13（Temurin 17 等 JDK 17 均可） |
| Gradle | 8.11.1（项目内含 wrapper） |
| Android Gradle Plugin | 8.7.3 |
| Android SDK Platform | 35 |
| Android SDK Build-Tools | 35.0.1 |

Windows 下：

```powershell
# 1. 设置 JDK 17 与 Android SDK（platform 35、build-tools 35.0.1 已安装）
$env:JAVA_HOME = 'C:\path\to\jdk-17'
$env:ANDROID_HOME = 'C:\path\to\Android\Sdk'

# 2. 在源码目录执行
cd 'D:\编程项目\网页生成器\源代码\Android'
.\gradlew.bat :app:assembleRelease
```

产物：`app/build/outputs/apk/release/app-release.apk`（Gradle `signingConfigs.release` 会读取 `keystore.properties` 自动写入签名）。发布到 `安装包` 目录后，也可运行统一签名脚本重新签名：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File 'D:\编程项目\网页生成器\签名\自动签名.ps1' -Target Apk
```

说明：

- 签名密码（`keystore.properties` 中的 `storePassword` / `keyPassword`）统一为 `Lxh20260711`；`签名\自动签名.ps1` 默认使用该密码为 EXE 和 APK 签名。

- 项目位于包含中文的路径下，`gradle.properties` 已设置 `android.overridePathCheck=true`；这是 AGP 允许非 ASCII 项目路径的官方开关。
- Gradle wrapper 的 `validateDistributionUrl=false` 是为了在初次生成 wrapper 时绕开当前网络无法校验官方地址的问题；构建时会正常下载 Gradle 8.11.1。
- 如果在中国大陆访问 `services.gradle.org` 较慢，可把 `gradle/wrapper/gradle-wrapper.properties` 中的 `distributionUrl` 换成可用的 Gradle 8.11.1 镜像地址。
- `keystore.properties` 与 `keystore/webcraft-release.jks` 是随项目提供的本地签名材料，仅用于本次交付的 APK 签名；若要正式上架应用商店，请替换成你自己的发布密钥并妥善保管。签名口令见 `keystore.properties`。

## 六、测试与验证

已执行：

- Gradle `:app:assembleRelease` 编译成功，Android Lint（release vital）无问题。
- APK 通过 `apksigner verify`（v2 签名）与 `aapt2 dump badging` 校验，确认无任何危险权限。
- 使用桌面版 `renderer` 的原始逻辑构建的浏览器版 codegen 与 `bridge.js` 进行了 mock 原生层测试：空白项目、模板项目、导入 HTML、实时生成、保存导出数据链路均通过。
- 渲染层模块用 esbuild 做了完整的语法/导入解析检查。

当前构建环境没有可用的 Android 真机或模拟器，因此未做真机启动截图验证；建议首次安装后在目标机型上走一遍「首次引导 → 新建 → 编辑 → 保存 → 在文件管理器中打开 `下载/WebCraft`」流程。

## 七、已知限制（Android 特有）

- **单个 HTML 文件导入**：Android 的单文件选择器只授予该文件本身的读取权限，无法读取它引用的同目录 CSS / JS / 图片。因此「导入网页」只自动带入内联的 `<style>` / `<script>` 和远程 CSS `@import`，并提示使用「从文件夹导入项目」以完整保留本地资源。
- **文件夹导入要求根目录存在 `index.html`**；导入时会保留原始文件名与相对目录结构（重名时追加序号）。
- **应用无 INTERNET 权限**：导入页面里的远程图片、远程 CSS / JS 在编辑器画布中不会联网加载；它们会保留在导出文件中，导出后用浏览器打开时照常加载。这也保证了离线优先。
- **不执行画布中的 `script.js`**（沿用桌面版限制；脚本会正常保存并在导出网页运行时生效）。
- **画布里的链接不会跳转**；编辑器会拦截导航。
- **卸载会删除应用工作区**（包括没有另外复制出去的项目）；导出在「下载/WebCraft」中的文件不会被卸载删除。
- **导出目录重名覆盖**：同一项目的重复保存会覆盖 `下载/WebCraft/<项目文件夹>` 中的同名文件；已从项目中删除的旧 assets 文件可能仍留在导出目录（不会影响当前网页，但可能占用空间）。在 Android 10+ 上，如果旧导出文件不是当前应用安装创建的，系统可能无法覆盖，建议先在文件管理器中清理旧目录。
- **触屏上从工具栏拖拽插入不生效**；点击工具按钮会在末尾或选中元素后插入，选中元素后可拖动手柄排序。
- 手机窄屏下开发者模式源码编辑区域有限，大量手写代码建议横屏或使用平板 / 外接键盘。
- **Android 8.0–9 的导出位置**在应用专属外部目录中，路径较深；Android 10+ 直接进入公共下载目录。
- 渲染层复用了现代 ES Modules / CSS，依赖系统 **Android System WebView**；请保持 WebView 为较新版本（建议 Chromium 80 以上）。过于陈旧、无法更新的 WebView 可能导致界面无法正常加载。
- 不支持桌面版的 Windows 任务栏固定、开始菜单与资源管理器集成功能（Android 不适用）。
- 模板和背景来自桌面版资源；应用内修改项目不会回写 APK 内资源，只会写入用户工作区。

## 八、后续可改进

- 将文件夹导入界面改造成可选择根目录或自动识别子目录中的 `index.html`。
- 导出时清理已从项目删除的旧资源文件。
- 增加项目重命名/删除/搜索与自动保存。
- 在真机或模拟器上补做端到端 UI 测试与截图回归。
