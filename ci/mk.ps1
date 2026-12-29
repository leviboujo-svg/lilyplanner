param($src,$name,$extra='')
$root=(Resolve-Path "$PSScriptRoot/..").Path; $out="$root\out\$name"; $tmp="$root\out\win-build"; $planner="$root/app/planner"
if(Test-Path $out){Remove-Item -Recurse -Force $out}; New-Item -ItemType Directory $out|Out-Null
Copy-Item "$tmp/sdk/lib/net462/Microsoft.Web.WebView2.Core.dll", "$tmp/sdk/runtimes/win-x64/native/WebView2Loader.dll" $out
$net = "$env:windir/Microsoft.NET/Framework64/v4.0.30319"; $winmd = "$env:windir/System32/WinMetadata"
$files = Get-ChildItem $planner -Recurse -File | ForEach-Object { "/res:$($_.FullName),planner/" + $_.FullName.Substring((Resolve-Path $planner).Path.Length + 1).Replace('\', '/') }
$a=@('/nologo','/noconfig','/target:winexe','/platform:x64','/optimize+',"/out:$out/Lily Planner.exe","/win32icon:$root/icon/app.ico","/win32manifest:$root/shell/win/app.manifest",'/r:System.dll','/r:System.Core.dll','/r:System.Drawing.dll','/r:System.Windows.Forms.dll',"/r:$net/System.Runtime.dll","/r:$net/System.Runtime.InteropServices.WindowsRuntime.dll","/r:$out/Microsoft.Web.WebView2.Core.dll","/r:$winmd/Windows.Foundation.winmd","/r:$winmd/Windows.UI.winmd","/r:$winmd/Windows.Data.winmd")
if($extra){$a+="/define:$extra"}
& "$net/csc.exe" $a $files $src "$tmp\Version.cs"
