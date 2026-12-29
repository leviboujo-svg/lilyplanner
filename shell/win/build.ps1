# Builds the Windows app into out/win from app/planner (run `node build.js app` first):  build.ps1 <version>
# Uses only the C# compiler that is part of Windows and Microsoft's WebView2 package.
param([Parameter(Mandatory)][string]$Version)
$ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'
$sdk = '1.0.2903.40'; $hash = 'EF128016DD1E51C59178C827ED5B8AA3322C57AFA8675D930F8109505542AD74'
$root = (Resolve-Path "$PSScriptRoot/../..").Path; $planner = "$root/app/planner"; $out = "$root\out\win"; $tmp = "$root\out\win-build"
if (!(Test-Path "$planner/index.html")) { throw 'app/planner is missing. Run: node build.js app' }
New-Item -ItemType Directory -Force $tmp | Out-Null

$zip = "$tmp/webview2-$sdk.zip"
if (!(Test-Path $zip)) { [Net.ServicePointManager]::SecurityProtocol = 'Tls12'; Invoke-WebRequest -UseBasicParsing "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$sdk/microsoft.web.webview2.$sdk.nupkg" -OutFile $zip }
if ((Get-FileHash $zip -Algorithm SHA256).Hash -ne $hash) { Remove-Item $zip; throw 'The WebView2 package does not match its checksum.' }
Expand-Archive $zip "$tmp/sdk" -Force

if (Test-Path $out) { Remove-Item -Recurse -Force $out }
New-Item -ItemType Directory $out | Out-Null
Copy-Item "$tmp/sdk/lib/net462/Microsoft.Web.WebView2.Core.dll", "$tmp/sdk/runtimes/win-x64/native/WebView2Loader.dll" $out
Copy-Item "$tmp/sdk/LICENSE.txt" "$out/WebView2 license.txt"   # Microsoft asks for it to travel with the two files
@"
using System.Reflection;
[assembly: AssemblyTitle("Lily Planner"), AssemblyProduct("Lily Planner"), AssemblyCompany("Lily Planner"), AssemblyCopyright("Lily Planner")]
[assembly: AssemblyVersion("$Version.0"), AssemblyFileVersion("$Version"), AssemblyInformationalVersion("$Version")]
[assembly: System.Runtime.Versioning.TargetFramework(".NETFramework,Version=v4.8")]
"@ | Set-Content "$tmp/Version.cs" -Encoding utf8

$net = "$env:windir/Microsoft.NET/Framework64/v4.0.30319"; $winmd = "$env:windir/System32/WinMetadata"
$files = Get-ChildItem $planner -Recurse -File | ForEach-Object { "/res:$($_.FullName),planner/" + $_.FullName.Substring((Resolve-Path $planner).Path.Length + 1).Replace('\', '/') }
& "$net/csc.exe" /nologo /noconfig /target:winexe /platform:x64 /optimize+ /warn:4 "/out:$out/Lily Planner.exe" "/win32icon:$root/icon/app.ico" "/win32manifest:$PSScriptRoot/app.manifest" `
  /r:System.dll /r:System.Core.dll /r:System.Drawing.dll /r:System.Windows.Forms.dll "/r:$net/System.Runtime.dll" "/r:$net/System.Runtime.InteropServices.WindowsRuntime.dll" "/r:$out/Microsoft.Web.WebView2.Core.dll" `
  "/r:$winmd/Windows.Foundation.winmd" "/r:$winmd/Windows.UI.winmd" "/r:$winmd/Windows.Data.winmd" $files "$PSScriptRoot\Program.cs" "$tmp\Version.cs"
if ($LASTEXITCODE) { throw 'csc failed' }
Get-ChildItem $out | ForEach-Object { '{0,9:N0}  {1}' -f $_.Length, $_.Name }
