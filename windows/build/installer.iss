; 网页工坊 Inno Setup 安装脚本
; 按机器安装（需要管理员权限），支持自定义安装路径、开始菜单/桌面/任务栏选项、离线安装与卸载清理。

#define MyAppName "网页工坊"
#define MyAppVersion "1.0.0"
#define MyAppPublisher "WebCraft"
#define MyAppExeName "网页工坊.exe"
#define MyDistDir "..\build\dist\网页工坊-win32-x64"
#define MyOutputDir "..\..\..\安装包"

[Setup]
AppId={{8D5F9A2C-3B7E-4C61-A9D2-5E8F1B3C7D04}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppVerName={#MyAppName} {#MyAppVersion}
AppPublisher={#MyAppPublisher}
VersionInfoVersion=1.0.0.0
VersionInfoCompany={#MyAppPublisher}
VersionInfoDescription={#MyAppName} 安装程序
VersionInfoProductName={#MyAppName}
DefaultDirName={autopf}\{#MyAppName}
DefaultGroupName={#MyAppName}
DisableProgramGroupPage=yes
DisableDirPage=no
UsePreviousAppDir=yes
UsePreviousTasks=yes
AllowNoIcons=yes
PrivilegesRequired=admin
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir={#MyOutputDir}
OutputBaseFilename=网页工坊-Setup-{#MyAppVersion}
SetupIconFile=..\assets\icon.ico
UninstallDisplayIcon={app}\{#MyAppExeName}
UninstallDisplayName={#MyAppName}
Compression=lzma2/max
SolidCompression=yes
WizardStyle=modern
ShowLanguageDialog=no
CloseApplications=yes
SetupLogging=yes

[Languages]
Name: "chinesesimplified"; MessagesFile: "compiler:Languages\ChineseSimplified.isl"

[Tasks]
Name: "startmenu"; Description: "在开始菜单中创建快捷方式"; GroupDescription: "附加任务："; Flags: checkedonce
Name: "desktopicon"; Description: "创建桌面快捷方式"; GroupDescription: "附加任务："; Flags: checkedonce
Name: "taskbar"; Description: "固定到任务栏（Windows 10/11 可能忽略，属于尽力而为）"; GroupDescription: "附加任务："

[Files]
Source: "{#MyDistDir}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "pin-taskbar.ps1"; DestDir: "{app}\tools"; Flags: ignoreversion

[Icons]
Name: "{autoprograms}\{#MyAppName}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; WorkingDir: "{app}"; Comment: "网页工坊 — 网页可视化编辑器"; IconFilename: "{app}\{#MyAppExeName}"; Tasks: startmenu
Name: "{autoprograms}\{#MyAppName}\卸载 {#MyAppName}"; Filename: "{uninstallexe}"; Tasks: startmenu
Name: "{autodesktop}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; WorkingDir: "{app}"; Comment: "网页工坊 — 网页可视化编辑器"; IconFilename: "{app}\{#MyAppExeName}"; Tasks: desktopicon

[Run]
Filename: "{sys}\WindowsPowerShell\v1.0\powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File ""{app}\tools\pin-taskbar.ps1"" -ExePath ""{app}\{#MyAppExeName}"" -Action pin"; StatusMsg: "正在固定到任务栏..."; Flags: runhidden runasoriginaluser; Tasks: taskbar
Filename: "{app}\{#MyAppExeName}"; Description: "立即启动 {#MyAppName}"; Flags: nowait postinstall skipifsilent runasoriginaluser

[UninstallRun]
Filename: "{sys}\WindowsPowerShell\v1.0\powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File ""{app}\tools\pin-taskbar.ps1"" -ExePath ""{app}\{#MyAppExeName}"" -Action unpin"; Flags: runhidden; RunOnceId: "WebCraftUnpinTaskbar"

[UninstallDelete]
Type: filesandordirs; Name: "{app}"
Type: filesandordirs; Name: "{userappdata}\网页工坊"
