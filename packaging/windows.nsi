Unicode true
!include "MUI2.nsh"
!include "x64.nsh"
!include "LogicLib.nsh"
!define V "1.0.1"
!define REG "Software\Microsoft\Windows\CurrentVersion\Uninstall\studio.luma.localphotos.machine"
!define APPFILE "Luma Photos.exe"
Name "$(Title)"
OutFile "${OUT}"
RequestExecutionLevel admin
InstallDir "$PROGRAMFILES64\Luma Photos"
SetCompressor /SOLID zlib
VIProductVersion "1.0.1.0"
VIAddVersionKey /LANG=1033 "FileDescription" "Luma Photos Setup"
VIAddVersionKey /LANG=1033 "ProductName" "Luma Photos"
VIAddVersionKey /LANG=1033 "FileVersion" "1.0.1"
VIAddVersionKey /LANG=1033 "ProductVersion" "1.0.1"
VIAddVersionKey /LANG=1033 "LegalCopyright" "Luma"
VIAddVersionKey /LANG=2052 "FileDescription" "光屿相册安装程序"
VIAddVersionKey /LANG=2052 "ProductName" "光屿相册"
VIAddVersionKey /LANG=2052 "FileVersion" "1.0.1"
VIAddVersionKey /LANG=2052 "ProductVersion" "1.0.1"
VIAddVersionKey /LANG=2052 "LegalCopyright" "Luma"
!define MUI_ICON "${STAGE}/icon.ico"
!define MUI_UNICON "${STAGE}/icon.ico"
!define MUI_LANGDLL_REGISTRY_ROOT "HKLM"
!define MUI_LANGDLL_REGISTRY_KEY "Software\LumaPhotos"
!define MUI_LANGDLL_REGISTRY_VALUENAME "Language"
BrandingText "Luma Photos   /   1.0.1"
ManifestDPIAware true
!define MUI_ABORTWARNING
!define MUI_TEXTCOLOR "1A3057"
!define MUI_BGCOLOR "FFFFFF"
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_RIGHT
!define MUI_HEADERIMAGE_BITMAP "${STAGE}/header.bmp"
!define MUI_WELCOMEFINISHPAGE_BITMAP "${STAGE}/welcome.bmp"
!define MUI_WELCOMEPAGE_TITLE "$(WelcomeTitle)"
!define MUI_WELCOMEPAGE_TEXT "$(WelcomeCopy)"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
; Open from the Start menu under the signed-in account, never as the installer admin.
!define MUI_FINISHPAGE_TITLE "$(ReadyTitle)"
!define MUI_FINISHPAGE_TEXT "$(FinishText)"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
!insertmacro MUI_LANGUAGE "SimpChinese"
LangString Title ${LANG_ENGLISH} "Luma Photos"
LangString Title ${LANG_SIMPCHINESE} "光屿相册"
LangString WelcomeTitle ${LANG_SIMPCHINESE} "欢迎使用光屿相册"
LangString WelcomeTitle ${LANG_ENGLISH} "Welcome to Luma Photos"
LangString WelcomeCopy ${LANG_SIMPCHINESE} "让照片回到拍摄的那一天。$\r$\n$\r$\n按时间、人物和地点浏览你的本地照片。直接打开照片文件夹，原件留在原处。$\r$\n$\r$\n如果正在更新，请先退出光屿相册。点击“下一步”选择安装位置。"
LangString WelcomeCopy ${LANG_ENGLISH} "Rediscover your photos by date, person and place. Open a local folder and keep your originals where they are.$\r$\n$\r$\nUpdating? Close Luma Photos first.$\r$\n$\r$\nChoose Next to select an installation folder."
LangString ReadyTitle ${LANG_SIMPCHINESE} "光屿相册已安装"
LangString ReadyTitle ${LANG_ENGLISH} "Luma Photos is ready"
LangString FinishText ${LANG_ENGLISH} "Open Luma Photos from the Start menu or desktop.$\r$\n$\r$\nChoose a photo folder to begin. If you are updating, your library and preferences stay in your user profile."
LangString FinishText ${LANG_SIMPCHINESE} "从开始菜单或桌面打开光屿相册。$\r$\n$\r$\n首次使用时，选择照片所在的文件夹即可开始浏览。$\r$\n$\r$\n如果是覆盖安装，原有图库和偏好设置仍保存在当前用户目录中。"
!insertmacro MUI_RESERVEFILE_LANGDLL
Function .onInit
  SetRegView 64
  !insertmacro MUI_LANGDLL_DISPLAY
  ${IfNot} ${RunningX64}
    MessageBox MB_OK "Windows x64 required"
    Abort
  ${EndIf}
  SetShellVarContext all
FunctionEnd
Function un.onInit
  SetRegView 64
  !insertmacro MUI_UNGETLANGUAGE
  SetShellVarContext all
FunctionEnd
Section
  SetOutPath "$INSTDIR"
  File /r "${STAGE}/Luma-Windows/*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  ReadRegStr $0 HKLM "${REG}" "DisplayName"
  ${If} $0 == "光屿相册 (x64)"
  ${OrIf} $0 == "光屿相册"
    StrCpy $0 "光屿相册"
  ${ElseIf} $0 == "Luma Photos (x64)"
  ${OrIf} $0 == "Luma Photos"
    StrCpy $0 "Luma Photos"
  ${Else}
    StrCpy $0 ""
  ${EndIf}
  ${If} $0 != ""
    Delete "$SMPROGRAMS\$0.lnk"
    Delete "$DESKTOP\$0.lnk"
  ${EndIf}
  CreateShortcut "$SMPROGRAMS\$(Title).lnk" "$INSTDIR\${APPFILE}"
  CreateShortcut "$DESKTOP\$(Title).lnk" "$INSTDIR\${APPFILE}"
  WriteRegStr HKLM "${REG}" "DisplayName" "$(Title)"
  WriteRegStr HKLM "${REG}" "Publisher" "Luma"
  WriteRegStr HKLM "${REG}" "DisplayIcon" "$INSTDIR\${APPFILE}"
  WriteRegStr HKLM "${REG}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKLM "${REG}" "DisplayVersion" "${V}"
  WriteRegStr HKLM "${REG}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKLM "${REG}" "NoModify" 1
  WriteRegDWORD HKLM "${REG}" "NoRepair" 1
SectionEnd
Section "Uninstall"
  Delete "$SMPROGRAMS\$(Title).lnk"
  Delete "$DESKTOP\$(Title).lnk"
  !include "${STAGE}/uninstall.nsh"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
  DeleteRegKey HKLM "${REG}"
  DeleteRegValue HKLM "Software\LumaPhotos" "Language"
  DeleteRegKey /ifempty HKLM "Software\LumaPhotos"
SectionEnd
