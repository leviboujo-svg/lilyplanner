# Checks the built Windows app (out/win) with throwaway folders and made-up plans. It opens and closes real windows for about a minute.
#   powershell -ExecutionPolicy Bypass -File shell/win/test.ps1 [-Exe <path>] [-Toast [-Click]]     -Toast also sends one notification, -Click clicks it with the mouse
param([string]$Exe = "$PSScriptRoot\..\..\out\win\Lily Planner.exe", [int]$Port = 9377, [switch]$Toast, [switch]$Click)
$ErrorActionPreference = 'Stop'; $Exe = (Resolve-Path $Exe).Path
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes, System.Windows.Forms
Add-Type @'
using System; using System.Text; using System.Runtime.InteropServices; using System.Collections.Generic;
public static class W {
  public struct RECT { public int L, T, R, B; }
  delegate bool Each(IntPtr h, IntPtr l);
  [DllImport("user32")] static extern bool EnumWindows(Each f, IntPtr l);
  [DllImport("user32")] static extern uint GetWindowThreadProcessId(IntPtr h, out int pid);
  [DllImport("user32", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32")] public static extern bool IsIconic(IntPtr h);
  [DllImport("user32")] public static extern bool IsZoomed(IntPtr h);
  [DllImport("user32")] public static extern bool ShowWindow(IntPtr h, int how);
  [DllImport("user32")] public static extern bool MoveWindow(IntPtr h, int x, int y, int w, int t, bool paint);
  [DllImport("user32")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32")] public static extern bool PostMessage(IntPtr h, int m, IntPtr w, IntPtr l);
  [DllImport("user32")] public static extern bool SetProcessDpiAwarenessContext(IntPtr c);
  [DllImport("user32", CharSet = CharSet.Unicode)] public static extern IntPtr SendMessage(IntPtr h, int m, IntPtr w, StringBuilder l);
  [DllImport("user32")] public static extern void keybd_event(byte k, byte s, int f, int e);
  [DllImport("user32")] public static extern void mouse_event(int f, int x, int y, int d, int e);
  [DllImport("dwmapi")] static extern int DwmGetWindowAttribute(IntPtr h, int what, out int v, int size);
  public static IntPtr[] Of(int pid, string cls) { var all = new List<IntPtr>(); EnumWindows((h, l) => { int p; GetWindowThreadProcessId(h, out p); var s = new StringBuilder(99); GetClassName(h, s, 99); int hid = 0; DwmGetWindowAttribute(h, 14, out hid, 4); if (p == pid && IsWindowVisible(h) && hid == 0 && s.ToString().StartsWith(cls)) all.Add(h); return true; }, IntPtr.Zero); return all.ToArray(); }
  public static string Rect(IntPtr h) { RECT r; GetWindowRect(h, out r); return r.L + "," + r.T + "," + (r.R - r.L) + "," + (r.B - r.T); }
}
'@
[void][W]::SetProcessDpiAwarenessContext([IntPtr]-4)
$tmp = Join-Path ([IO.Path]::GetTempPath()) "lily-test-$PID"; $data = "$tmp\data"; $old = "$tmp\old"; $script:bad = 0
function Check($name, $ok, $note = '') { if (!$ok) { $script:bad++ }; '{0}  {1}{2}' -f $(if ($ok) { 'ok  ' } else { 'FAIL' }), $name, $(if ($note -ne '') { "  [$note]" }) }
function Wait-Until($what, $seconds = 20) { $end = (Get-Date).AddSeconds($seconds); do { $r = & $what; if ($r) { return $r }; Start-Sleep -Milliseconds 50 } while ((Get-Date) -lt $end); $null }
function Put($file, $text) { New-Item -ItemType Directory -Force (Split-Path $file) | Out-Null; [IO.File]::WriteAllText($file, $text) }
function Print-Of($dir) { (Get-ChildItem $dir -Recurse -Force -File | Sort-Object FullName | ForEach-Object { $_.FullName + (Get-FileHash $_.FullName).Hash + $_.LastWriteTimeUtc.Ticks + $_.CreationTimeUtc.Ticks }) -join "`n" }

# Chrome's debugging protocol, enough of it to run a line of JavaScript in the page
function Connect-Page {
  $t = Wait-Until { try { (Invoke-RestMethod "http://127.0.0.1:$Port/json" -TimeoutSec 2) | Where-Object { $_.type -eq 'page' -and $_.url -like 'planner://*' } } catch { } }
  if (!$t) { throw 'The page did not open.' }
  $script:ws = New-Object Net.WebSockets.ClientWebSocket; $script:ws.ConnectAsync([Uri]$t.webSocketDebuggerUrl, [Threading.CancellationToken]::None).Wait(); $script:n = 0
}
function Send-Page($method, $params) {
  $script:n++; $none = [Threading.CancellationToken]::None
  $b = [Text.Encoding]::UTF8.GetBytes((@{ id = $script:n; method = $method; params = $params } | ConvertTo-Json -Depth 6 -Compress))
  $script:ws.SendAsync([ArraySegment[byte]]::new($b), 'Text', $true, $none).Wait(); $buf = [byte[]]::new(1MB)
  while ($true) {
    $s = New-Object IO.MemoryStream
    do { $r = $script:ws.ReceiveAsync([ArraySegment[byte]]::new($buf), $none).Result; $s.Write($buf, 0, $r.Count) } until ($r.EndOfMessage)
    $m = [Text.Encoding]::UTF8.GetString($s.ToArray()) | ConvertFrom-Json; if ($m.id -eq $script:n) { return $m.result }
  }
}
function Js($code) { $r = Send-Page 'Runtime.evaluate' @{ expression = "(async () => { $code })()"; awaitPromise = $true; returnByValue = $true; userGesture = $true }; if ($r.exceptionDetails) { return 'threw ' + $r.exceptionDetails.exception.description }; $r.result.value }

function Start-App { $script:p = Start-Process $Exe -PassThru; $script:h = Wait-Until { [W]::Of($script:p.Id, 'WindowsForms10.Window') | Select-Object -First 1 }; if (!$script:h) { throw 'No window appeared.' }; Connect-Page; [void](Wait-Until { (Js 'return document.readyState') -eq 'complete' }) }
function Stop-App { [void][W]::PostMessage($script:h, 16, [IntPtr]::Zero, [IntPtr]::Zero); $script:p.WaitForExit(10000) }
function Dialog { Wait-Until { [W]::Of($script:p.Id, '#32770') | Select-Object -First 1 } 10 }
function Find($dialog, $id, $class) { $any = [Windows.Automation.AutomationElement]; $c = New-Object Windows.Automation.AndCondition((New-Object Windows.Automation.PropertyCondition($any::AutomationIdProperty, $id)), (New-Object Windows.Automation.PropertyCondition($any::ClassNameProperty, $class))); Wait-Until { $any::FromHandle($dialog).FindFirst('Descendants', $c) } }
function Press($dialog, [int]$id) { Start-Sleep -Milliseconds 700; [void][W]::PostMessage($dialog, 0x111, [IntPtr]$id, [IntPtr]::Zero); [void](Wait-Until { !([W]::Of($script:p.Id, '#32770')) } 15) }

$keep = 'LILY_DATA', 'LILY_OLD', 'WEBVIEW2_BROWSER_EXECUTABLE_FOLDER', 'WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS' | ForEach-Object { , @($_, [Environment]::GetEnvironmentVariable($_)) }
$key = 'HKCU:\Software\Classes\AppUserModelId\com.lilyplanner.app'; $had = Test-Path $key; if ($had) { $Toast = $false; 'SKIP  notifications: Lily Planner is really in use on this computer' }
try {
  $env:LILY_DATA = $data; $env:LILY_OLD = $old; $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = "--remote-debugging-port=$Port"
  $good = [ordered]@{ 'Local Storage/leveldb/000003.log' = 'made-up plans'; 'Local Storage/leveldb/CURRENT' = "MANIFEST-000001`n"; 'IndexedDB/planner_lily_0.indexeddb.leveldb/000003.log' = 'made-up index'; 'IndexedDB/planner_lily_0.indexeddb.blob/1/00/5 +%#&.bin' = "$([char]0)$([char]1)picture" }
  foreach ($f in $good.Keys) { Put "$old/$f" $good[$f] }
  foreach ($f in 'Cookies', 'window.json', 'secret.txt', 'Local Storage/other.txt', 'IndexedDB/https_example.com_0.indexeddb.leveldb/000003.log') { Put "$old/$f" $(if ($f -eq 'window.json') { '{"x":140,"y":90,"width":1000,"height":700,"max":false}' } else { 'SECRET' }) }
  Put "$tmp\secret.txt" 'SECRET'; $before = Print-Of $old
  $hold = [IO.File]::Open("$old/Local Storage/leveldb/000003.log", 'Open', 'ReadWrite', 'ReadWrite')   # as an open Electron copy would

  '--- first start'
  Start-App
  $k = [Windows.Forms.Screen]::PrimaryScreen; $rect = [W]::Rect($h)
  Check 'window position of the Electron version is used the first time' ($rect -match '^\d+,\d+,\d+,\d+$' -and [math]::Abs(([double]($rect -split ',')[2] / [double]($rect -split ',')[3]) - 1000 / 700) -lt .01) $rect
  Check 'page address and secure context' ((Js 'return location.href + " " + location.origin + " " + isSecureContext') -eq 'planner://lily/index.html planner://lily true')
  Check 'the window appears with the page already drawn' ((Js 'return performance.getEntriesByName("first-contentful-paint").length') -eq 1)
  Check 'planner drew itself' ((Js 'return document.querySelector("#board").children.length') -gt 0) (Js 'return document.title')
  Check 'all fonts load' ((Js 'await Promise.all([...document.fonts].map(f => f.load())); return [...document.fonts].map(f => f.status).join()') -match '^(loaded,?)+$')
  Check 'MIME types' ((Js 'const t = []; for (const f of ["index.html", "app.js", "fonts/anton-latin-400-normal.woff2"]) t.push((await fetch(f)).headers.get("content-type")); return t.join("|")') -eq 'text/html; charset=utf-8|text/javascript; charset=utf-8|font/woff2')
  Check 'missing file is 404' ((Js 'return (await fetch("/nothing.js")).status') -eq 404)
  Check 'other sites cannot be fetched' ((Js 'return fetch("https://example.com").then(() => "open", () => "blocked")') -eq 'blocked')
  Check 'window.claude has only use, read-only' ((Js 'const d = Object.getOwnPropertyDescriptor(window, "claude"); return Object.keys(claude).join() + d.writable + d.configurable + Object.isFrozen(claude)') -eq 'usefalsefalsetrue')
  $shape = 'const w = o => Object.entries(o).map(([k, v]) => k + (typeof v === "object" ? "{" + w(v) + "}" : "")).join(); const a = await claude.use("downloads"), b = await claude.use("desktop"); return w(a) + " " + w(b) + " " + await claude.use("other")'
  Check 'its shape' ((Js $shape) -eq 'save app{dock{setIcon,setBadge}},os{platform},window{setOptions},permissions{request},notification{show} null')
  Check 'its answers' ((Js 'const d = await claude.use("desktop"); return JSON.stringify([await d.os.platform(), await d.app.dock.setBadge("3"), await d.app.dock.setIcon("x"), await d.window.setOptions({}), await d.permissions.request(["notifications"])])') -eq '["win32",false,null,null,{"notifications":"granted"}]')
  Check 'sound without a click' ((Send-Page 'Runtime.evaluate' @{ expression = 'new AudioContext().state'; userGesture = $false }).result.value -eq 'running')
  Check 'spellcheck off' ((Js 'const t = document.createElement("textarea"); document.body.append(t); const s = t.spellcheck; t.remove(); return s') -eq $false)
  Check 'other navigation is blocked' ((Js 'location.href = "https://example.com/"; await new Promise(r => setTimeout(r, 700)); return location.href') -eq 'planner://lily/index.html')
  Check 'popups are blocked' ((Js 'const w = window.open("http://example.com/"); return String(w)') -eq 'null')
  $kept = [Windows.Forms.Clipboard]::GetText()
  Check 'clipboard write works, read does not' ((Js 'await navigator.clipboard.writeText("made-up backup"); return navigator.clipboard.readText().then(() => "read", () => "written")') -eq 'written' -and [Windows.Forms.Clipboard]::GetText() -eq 'made-up backup') (Js 'return navigator.clipboard.writeText("made-up backup").then(() => "ok", e => String(e))')
  if ($kept) { [Windows.Forms.Clipboard]::SetText($kept) }

  '--- old plans'
  $list = Js 'return JSON.stringify((await (await fetch("/old/list.json")).json()).sort((a, b) => a.path < b.path ? -1 : 1))'
  Check 'list.json has exactly the allowed files' (((($list | ConvertFrom-Json) | ForEach-Object { "$($_.path)=$($_.size)" } | Sort-Object) -join '|') -eq (($good.Keys | ForEach-Object { "$_=$($good[$_].Length)" } | Sort-Object) -join '|')) $list
  foreach ($f in $good.Keys) { $url = '/old/' + (($f -split '/' | ForEach-Object { [Uri]::EscapeDataString($_) }) -join '/'); $got = Js "const b = await (await fetch('$url')).arrayBuffer(); return btoa(String.fromCharCode(...new Uint8Array(b)))"; Check "bytes of $f" ($got -eq [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($good[$f]))) }
  $win = [Uri]::EscapeDataString("$tmp\secret.txt"); $slash = "$tmp\secret.txt".Replace('\', '/')
  foreach ($u in 'secret.txt', 'Cookies', 'window.json', '../secret.txt', '%2e%2e/secret.txt', '..%2fsecret.txt', '%2e%2e%2fsecret.txt', '%2e%2e%5csecret.txt', '..%5csecret.txt', '..\secret.txt', '%252e%252e/secret.txt', 'Local%20Storage/other.txt', 'Local%20Storage/leveldb/../../secret.txt', 'Local%20Storage/leveldb/..%2f..%2fsecret.txt', 'Local%20Storage/leveldb/..%5c..%5csecret.txt', 'Local%20Storage%5cleveldb%5cCURRENT', 'Local%20Storage/leveldb/CURRENT%00', 'Local%20Storage/leveldb/CURRENT::$DATA', 'Local%20Storage/leveldb', 'IndexedDB/https_example.com_0.indexeddb.leveldb/000003.log', $win, $slash, "/$slash", "%5c%5c?%5c$win", '') {
    $r = Js ("const r = await fetch('planner://lily/old/" + $u.Replace('\', '\\') + "'); return r.status + ' ' + (await r.text()).includes('SECRET')"); Check "blocked: old/$($u -replace [regex]::Escape([Uri]::EscapeDataString($tmp)), '<tmp>')" ($r -eq '404 False') $r
  }

  '--- saving a file'
  $ask = 'const d = await claude.use("downloads"); return d.save({ filename: "a/b\\made-up.json", data: "{\"caf\u00e9\":\"\ud83c\udf38\\n2\"}" }).then(v => "saved " + v, e => "rejected " + e.message)'
  Js "window.r = 'waiting'; (async () => { $ask })().then(v => r = v); return 1" | Out-Null; $d = Dialog; Check 'save dialog opens' ($d) ; Press $d '2'; Check 'cancel rejects' ((Wait-Until { $x = Js 'return r'; if ($x -ne 'waiting') { $x } }) -eq 'rejected cancelled')
  Js "window.r = 'waiting'; (async () => { $ask })().then(v => r = v); return 1" | Out-Null; $d = Dialog
  $box = [IntPtr](Find $d '1001' 'Edit').Current.NativeWindowHandle; $name = New-Object Text.StringBuilder 300; [void][W]::SendMessage($box, 13, [IntPtr]300, $name); Check 'only the file name is suggested' ("$name" -match '^made-up(\.json)?$') "$name"
  [void][W]::PostMessage($box, 0xB1, [IntPtr]0, [IntPtr]-1); foreach ($ch in "$tmp\saved.json".ToCharArray()) { [void][W]::PostMessage($box, 0x102, [IntPtr][int]$ch, [IntPtr]1) }   # typed, or the dialog ignores it
  Start-Sleep -Milliseconds 700; [void][W]::SendMessage($box, 13, [IntPtr]300, $name); if ("$name" -ne "$tmp\saved.json") { throw "Could not type into the dialog: $name" }; Press $d '1'; $r = Wait-Until { $x = Js 'return r'; if ($x -ne 'waiting') { $x } }
  Check 'file saved as UTF-8 without a mark' ($r -eq 'saved undefined' -and [Convert]::ToBase64String([IO.File]::ReadAllBytes("$tmp\saved.json")) -eq [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes("{`"caf$([char]0xe9)`":`"$([char]::ConvertFromUtf32(0x1f338))\n2`"}"))) $r

  '--- window'
  [void][W]::ShowWindow($h, 6); Start-Sleep -Milliseconds 300
  $ticks = Js 'let n = 0; const t = setInterval(() => n++, 50); await new Promise(r => setTimeout(r, 8000)); clearInterval(t); return n'
  Check 'timers run at full speed while minimised' ([W]::IsIconic($h) -and $ticks -gt 140) "$ticks of 160 ticks, page is $(Js 'return document.visibilityState')"
  $s = Start-Process $Exe -PassThru; $gone = $s.WaitForExit(8000); Start-Sleep -Milliseconds 500
  Check 'a second start closes itself and brings the first window forward' ($gone -and ![W]::IsIconic($h) -and [W]::GetForegroundWindow() -eq $h)
  function Keys([int[]]$k) { foreach ($x in $k) { [W]::keybd_event($x, 0, 0, 0) }; [array]::Reverse($k); foreach ($x in $k) { [W]::keybd_event($x, 0, 2, 0) }; Start-Sleep -Milliseconds 400 }
  if ([W]::GetForegroundWindow() -eq $h) {
    $now = Js 'window.same = 1; return devicePixelRatio'; foreach ($k in @(0x11, 0x52), @(0x74), @(0x11, 0x50), @(0x11, 0x46), @(0x11, 0xBB), @(0x7B), @(0x11, 0x10, 0x49)) { Keys $k }
    Check 'no browser shortcuts (reload, print, find, zoom, developer tools)' ((Js 'return window.same + " " + devicePixelRatio') -eq "1 $now" -and [W]::Of($p.Id, '').Count -eq 1)
    Js 'const t = document.createElement("textarea"); t.id = "made-up"; t.value = "abc"; document.body.append(t); t.focus(); t.select(); return 1' | Out-Null; Keys 0x11, 0x58; $cut = Js 'return document.activeElement.value'; Keys 0x11, 0x5A
    Check 'but cut and undo work' ($cut -eq '' -and (Js 'const t = document.activeElement, v = t.value; t.remove(); return v') -eq 'abc')
    if ($kept) { [Windows.Forms.Clipboard]::SetText($kept) }
  } else { 'SKIP  keyboard: another window is in front' }
  if ($Toast) {
    [void][W]::ShowWindow($h, 6); Js 'await (await claude.use("desktop")).notification.show({ body: "A made-up reminder" }); return 1' | Out-Null
    $history = [Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime]::History
    $on = [Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime]::CreateToastNotifier('com.lilyplanner.app').Setting
    if ("$on" -ne 'Enabled') { "SKIP  notifications: Windows says $on on this computer" } else {
    Check 'Windows took the notification' (Wait-Until { $history.GetHistory('com.lilyplanner.app') | Where-Object { $_.Content.InnerText -like '*A made-up reminder*' } } 5)
    if ($Click) {   # with Do not disturb on there is no popup, so click it in the notification centre
      [W]::keybd_event(0x5B, 0, 0, 0); [W]::keybd_event(0x4E, 0, 0, 0); [W]::keybd_event(0x4E, 0, 2, 0); [W]::keybd_event(0x5B, 0, 2, 0)
      $any = [Windows.Automation.AutomationElement]; $c = New-Object Windows.Automation.PropertyCondition($any::NameProperty, 'A made-up reminder')
      $t = Wait-Until { $any::RootElement.FindFirst('Descendants', $c) } 15
      if ($t) { $r = $t.Current.BoundingRectangle; [Windows.Forms.Cursor]::Position = New-Object Drawing.Point([int]($r.X + 20), [int]($r.Y + $r.Height / 2)); Start-Sleep -Milliseconds 300; [W]::mouse_event(2, 0, 0, 0, 0); [W]::mouse_event(4, 0, 0, 0, 0) }
      Check 'clicking it brings the window forward' ($t -and (Wait-Until { ![W]::IsIconic($h) -and [W]::GetForegroundWindow() -eq $h } 8)) $(if (!$t) { 'not found on screen' })
    }
    }
    try { $history.Clear('com.lilyplanner.app') } catch { }; [void][W]::ShowWindow($h, 9)
  }
  [void][W]::MoveWindow($h, 10, 10, 100, 100, $true); $r = [W]::Rect($h) -split ','; $dpi = (Js 'return devicePixelRatio')
  Check 'smallest size is 420 x 560' ([int]$r[2] -eq [int][math]::Floor(420 * $dpi) -and [int]$r[3] -eq [int][math]::Floor(560 * $dpi)) "$($r[2]) x $($r[3]) at $dpi"
  [void][W]::MoveWindow($h, 173, 61, 1111, 777, $true); $put = [W]::Rect($h)

  '--- storage'
  Js 'localStorage.setItem("made-up", "plan 1"); await new Promise((ok, no) => { const r = indexedDB.open("made-up", 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onerror = no; r.onsuccess = () => { const t = r.result.transaction("s", "readwrite"); t.objectStore("s").put(new Blob(["picture 1"]), "k"); t.oncomplete = ok; t.onerror = no; }; }); return 1' | Out-Null
  $read = 'return localStorage.getItem("made-up") + "|" + await new Promise(ok => { const r = indexedDB.open("made-up", 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => { const g = r.result.transaction("s").objectStore("s").get("k"); g.onsuccess = async () => ok(g.result ? await g.result.text() : null); }; })'
  Check 'closing the window ends the app' (Stop-App)
  Start-App
  Check 'plans and pictures survive a restart (saved right before closing)' ((Js $read) -eq 'plan 1|picture 1') (Js $read)
  Check 'position and size are remembered' ([W]::Rect($h) -eq $put) "$put -> $([W]::Rect($h))"
  [void][W]::ShowWindow($h, 3); Start-Sleep -Milliseconds 300; [void](Stop-App); Start-App
  Check 'maximised is remembered' ([W]::IsZoomed($h)); [void][W]::ShowWindow($h, 9); Start-Sleep -Milliseconds 300
  Check 'and so is the size behind it' ([W]::Rect($h) -eq $put) ([W]::Rect($h)); [void][W]::ShowWindow($h, 6); [void](Stop-App)
  $ok = 0; foreach ($i in 1..5) { Start-App; if ((Js 'return localStorage.getItem("n")') -eq $(if ($i -gt 1) { "$($i - 1)" })) { $ok++ }; Js "localStorage.setItem('n', '$i')" | Out-Null; [void](Stop-App) }
  Check 'five quick close-and-open rounds keep the last change' ($ok -eq 5) "$ok of 5"
  Start-App; Check 'closing while minimised kept the place' ([W]::Rect($h) -eq $put) ([W]::Rect($h))
  Js 'localStorage.setItem("n", "killed"); return 1' | Out-Null; Start-Sleep 6; $p.Kill(); [void]$p.WaitForExit(5000); Start-App
  Check 'plans survive a crash of the app' ((Js 'return localStorage.getItem("n")') -eq 'killed'); [void](Stop-App)
  $hold.Close(); $hold = $null
  Check 'the old folder is exactly as it was' ((Print-Of $old) -eq $before)
  $env:WEBVIEW2_BROWSER_EXECUTABLE_FOLDER = "$tmp\none"; $script:p = Start-Process $Exe -PassThru; $d = Dialog; if ($d) { Press $d '2' }
  Check 'without WebView2 it says so and closes' ($d -and $p.WaitForExit(5000)); $env:WEBVIEW2_BROWSER_EXECUTABLE_FOLDER = $null
  $env:LILY_OLD = "$tmp\none"; Start-App; Check 'no old plans: list.json is 404' ((Js 'return (await fetch("/old/list.json")).status') -eq 404); [void](Stop-App); Check 'and no folder is made for them' (!(Test-Path "$tmp\none"))
} finally {
  if (!$had -and (Test-Path $key)) { Remove-Item $key }
  if ($hold) { $hold.Close() }; if ($p -and !$p.HasExited) { $p.Kill() }
  foreach ($v in $keep) { [Environment]::SetEnvironmentVariable($v[0], $v[1]) }
  Start-Sleep 2; Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
}
if ($bad) { "$bad checks failed"; exit 1 } else { 'All checks passed' }
