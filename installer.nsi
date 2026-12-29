Unicode true
!include "MUI2.nsh"
!include "LogicLib.nsh"
!define NAME "Lily Planner"
Name "${NAME}"
OutFile "out\Lily Planner Setup.exe"
InstallDir "$LOCALAPPDATA\Programs\Lily Planner"
RequestExecutionLevel user
SetCompressor /SOLID lzma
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
!define TOAST "Software\Classes\AppUserModelId\com.lilyplanner.app"   ; the app writes it with its first reminder
!define RUNTIME "Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}"

; Asks a running copy to close and save, then waits up to 15 seconds until its file is free to replace.
!macro CLOSE_APP
  nsExec::Exec 'taskkill /IM "Lily Planner.exe"'
  Pop $0
  StrCpy $1 0
  ${DoWhile} ${FileExists} "$INSTDIR\Lily Planner.exe"
    ClearErrors
    FileOpen $0 "$INSTDIR\Lily Planner.exe" a
    ${IfNot} ${Errors}
      FileClose $0
      ${Break}
    ${EndIf}
    IntOp $1 $1 + 1
    ${IfThen} $1 > 60 ${|} ${Break} ${|}
    Sleep 250
  ${Loop}
!macroend

; The files of the Electron versions (1.0.2 and earlier), by name, so nothing else in the folder can be lost.
!macro REMOVE_ELECTRON
  Delete "$INSTDIR\LICENSE"
  Delete "$INSTDIR\LICENSES.chromium.html"
  Delete "$INSTDIR\version"
  Delete "$INSTDIR\chrome_100_percent.pak"
  Delete "$INSTDIR\chrome_200_percent.pak"
  Delete "$INSTDIR\resources.pak"
  Delete "$INSTDIR\d3dcompiler_47.dll"
  Delete "$INSTDIR\dxcompiler.dll"
  Delete "$INSTDIR\dxil.dll"
  Delete "$INSTDIR\electron_wer.dll"
  Delete "$INSTDIR\ffmpeg.dll"
  Delete "$INSTDIR\libEGL.dll"
  Delete "$INSTDIR\libGLESv2.dll"
  Delete "$INSTDIR\vk_swiftshader.dll"
  Delete "$INSTDIR\vulkan-1.dll"
  Delete "$INSTDIR\vk_swiftshader_icd.json"
  Delete "$INSTDIR\icudtl.dat"
  Delete "$INSTDIR\snapshot_blob.bin"
  Delete "$INSTDIR\v8_context_snapshot.bin"
  Delete "$INSTDIR\resources\app.asar"
  RMDir "$INSTDIR\resources"
  Delete "$INSTDIR\locales\*.pak"
  RMDir "$INSTDIR\locales"
!macroend

Section   ; saved plans are in AppData\Local\Lily Planner and (Electron) AppData\Roaming\Lily Planner: never touched here
  !insertmacro CLOSE_APP
  SetOutPath "$INSTDIR"
  File "out\win\*.*"
  !insertmacro REMOVE_ELECTRON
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

  ; Windows 11 has WebView2 built in. (This 32-bit installer sees the machine-wide key under WOW6432Node, which is where it is.)
  ReadRegStr $0 HKLM "SOFTWARE\${RUNTIME}" "pv"
  ${If} $0 == ""
  ${OrIf} $0 == "0.0.0.0"
    ReadRegStr $0 HKCU "Software\${RUNTIME}" "pv"
  ${EndIf}
  ${If} $0 == ""
  ${OrIf} $0 == "0.0.0.0"
    MessageBox MB_OKCANCEL|MB_ICONINFORMATION "Lily Planner is installed, but it needs a free part of Windows from Microsoft called WebView2, which is missing on this computer.$\n$\nChoose OK to open Microsoft's download page. Install it, then open Lily Planner." /SD IDCANCEL IDCANCEL +2
      ExecShell "open" "https://developer.microsoft.com/microsoft-edge/webview2/consumer"
  ${EndIf}
SectionEnd

Section "Uninstall"   ; saved plans in AppData are left alone
  !insertmacro CLOSE_APP
  Delete "$SMPROGRAMS\Lily Planner.lnk"
  Delete "$DESKTOP\Lily Planner.lnk"
  Delete "$INSTDIR\Lily Planner.exe"
  Delete "$INSTDIR\Microsoft.Web.WebView2.Core.dll"
  Delete "$INSTDIR\WebView2Loader.dll"
  Delete "$INSTDIR\WebView2 license.txt"
  !insertmacro REMOVE_ELECTRON
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"   ; only if nothing else is in it
  DeleteRegKey HKCU "${UN}"
  DeleteRegKey HKCU "${TOAST}"
SectionEnd
