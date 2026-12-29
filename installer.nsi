Unicode true
!include "MUI2.nsh"
!define NAME "Lily Planner"
Name "${NAME}"
OutFile "out\Lily Planner Setup.exe"
InstallDir "$LOCALAPPDATA\Programs\Lily Planner"
RequestExecutionLevel user
SetCompressor /SOLID lzma
SetCompressorDictSize 64
!define MUI_ICON "icon/app.ico"
!define MUI_UNICON "icon/app.ico"
!define MUI_FINISHPAGE_RUN "$INSTDIR\Lily Planner.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Open Lily Planner"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
VIProductVersion "${VER}.0"
VIAddVersionKey "ProductName" "${NAME}"
VIAddVersionKey "FileDescription" "${NAME} Setup"
VIAddVersionKey "FileVersion" "${VER}"
VIAddVersionKey "ProductVersion" "${VER}"
VIAddVersionKey "LegalCopyright" "${NAME}"
!define UN "Software\Microsoft\Windows\CurrentVersion\Uninstall\LilyPlanner"
Section
  nsExec::Exec 'taskkill /IM "Lily Planner.exe"'   ; ask a running copy to close, so it can be replaced
  Sleep 1200
  IfFileExists "$INSTDIR\Lily Planner.exe" 0 +2
    RMDir /r "$INSTDIR\resources"
  SetOutPath "$INSTDIR"
  File /r "out/Lily Planner-win32-x64/*.*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortCut "$SMPROGRAMS\Lily Planner.lnk" "$INSTDIR\Lily Planner.exe"
  CreateShortCut "$DESKTOP\Lily Planner.lnk" "$INSTDIR\Lily Planner.exe"
  WriteRegStr HKCU "${UN}" "DisplayName" "${NAME}"
  WriteRegStr HKCU "${UN}" "DisplayVersion" "${VER}"
  WriteRegStr HKCU "${UN}" "Publisher" "${NAME}"
  WriteRegStr HKCU "${UN}" "DisplayIcon" "$INSTDIR\Lily Planner.exe"
  WriteRegStr HKCU "${UN}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${UN}" "NoModify" 1
  WriteRegDWORD HKCU "${UN}" "NoRepair" 1
SectionEnd
Section "Uninstall"   ; the planner's own data in AppData is left alone
  nsExec::Exec 'taskkill /IM "Lily Planner.exe"'
  Sleep 1200
  Delete "$SMPROGRAMS\Lily Planner.lnk"
  Delete "$DESKTOP\Lily Planner.lnk"
  IfFileExists "$INSTDIR\Lily Planner.exe" 0 +2
    RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "${UN}"
SectionEnd
