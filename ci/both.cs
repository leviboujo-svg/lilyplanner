// Lily Planner for Windows: one window around the WebView2 runtime that Windows already has.
// The planner's files are inside the exe and are served at planner://lily/, where her saved plans live.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Win32;
using Windows.UI.Notifications;

class Planner : Form {
  const string Id = "com.lilyplanner.app", Origin = "planner://lily/", Runtime = "https://developer.microsoft.com/microsoft-edge/webview2/consumer";
  // The three in the middle keep timers and the study chime running while the window is minimised or covered. Without a sandbox around the
  // graphics process the planner opens a quarter of a second sooner. It only ever draws the planner's own page, which stays sandboxed.
  const string Flags = "--autoplay-policy=no-user-gesture-required --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows --disable-gpu-sandbox";
  static readonly string Test = Environment.GetEnvironmentVariable("LILY_DATA");
  static readonly string Data = string.IsNullOrEmpty(Test) ? Path.Combine(Folder(Environment.SpecialFolder.LocalApplicationData), "Lily Planner") : Path.GetFullPath(Test);
  // Plans from the Electron version, only ever read. A test run (LILY_DATA) never falls back to the real ones.
  static readonly string Old = Environment.GetEnvironmentVariable("LILY_OLD") ?? (string.IsNullOrEmpty(Test) ? Path.Combine(Folder(Environment.SpecialFolder.ApplicationData), "Lily Planner") : null);
  static readonly string Spot = Path.Combine(Data, "window.json");

  // The same window.claude the Electron preload gave the planner. Spellcheck was off on Windows.
  const string Bridge = @"(() => {
    new MutationObserver((_, o) => { o.disconnect(); document.documentElement.spellcheck = false; }).observe(document, { childList: true });
    const host = chrome.webview, waiting = new Map(), yes = async () => { }; let n = 0;
    host.addEventListener('message', e => { const [id, ok, error] = e.data.split('\n'), [done, fail] = waiting.get(id); waiting.delete(id); error ? fail(new Error(error)) : done(ok === '1'); });
    const ask = (what, name, data) => new Promise((done, fail) => { waiting.set(String(++n), [done, fail]); host.postMessage([n, what, String(name).replace(/\n/g, ' '), data].join('\n')); });
    addEventListener('DOMContentLoaded', () => requestAnimationFrame(() => requestAnimationFrame(() => host.postMessage('0\ndrawn'))));
    const freeze = o => { Object.values(o).forEach(v => typeof v === 'object' && freeze(v)); return Object.freeze(o); };
    const downloads = freeze({ save: async ({ filename, data }) => { if (!await ask('save', filename, String(data))) throw new Error('cancelled'); } });
    const desktop = freeze({ app: { dock: { setIcon: yes, setBadge: async () => false } }, os: { platform: async () => 'win32' }, window: { setOptions: yes }, permissions: { request: async () => ({ notifications: 'granted' }) }, notification: { show: async ({ body }) => { await ask('notify', '', String(body)); } } });
    Object.defineProperty(window, 'claude', { enumerable: true, value: freeze({ use: async name => name === 'downloads' ? downloads : name === 'desktop' ? desktop : null }) });
  })()";

  CoreWebView2Environment env;
  Task<CoreWebView2Environment> starting;
  CoreWebView2Controller view;
  readonly IntPtr[] icons = new IntPtr[2];
  bool ready, max, startMax;
  int crashes;
  ToastNotification toast;

  [STAThread]
  static void Main() {
    SetCurrentProcessExplicitAppUserModelID(Id);
    bool first;
    // One window per data folder: a second start only brings the first one forward.
    using (var call = new EventWaitHandle(false, EventResetMode.AutoReset, "LilyPlanner-" + Hash(Data.ToLowerInvariant()), out first)) {
      if (!first) { AllowSetForegroundWindow(-1); call.Set(); return; }
      Directory.CreateDirectory(Data);
      Application.EnableVisualStyles();
      var win = new Planner();
      ThreadPool.RegisterWaitForSingleObject(call, (s, late) => { try { win.BeginInvoke((Action)win.Forward); } catch (InvalidOperationException) { } }, null, -1, false);
      Application.Run(win);
    }
  }

  Planner() {
    starting = Engine();
    Text = "Lily Planner"; BackColor = Color.FromArgb(0xf9, 0xd3, 0xda); AutoScaleMode = AutoScaleMode.None; StartPosition = FormStartPosition.Manual;
  }

  // ---------- window ----------
  float Zoom { get { return GetDpiForWindow(Handle) / 96f; } }

  // Sizes in window.json are pixels with the dpi they were saved at. The Electron version's file has no dpi: it is in 96ths of an inch.
  void Place() {
    string t = "";
    foreach (var f in new[] { Spot, Old == null ? Spot : Path.Combine(Old, "window.json") }) try { t = Encoding.UTF8.GetString(Bytes(f)); break; } catch (Exception) { }
    Func<string, float?> num = k => { var m = Regex.Match(t, "\"" + k + "\":(-?\\d+)"); return m.Success ? float.Parse(m.Groups[1].Value) : (float?)null; };
    float? x = num("x"), y = num("y"), w = num("width"), h = num("height"), dpi = num("dpi");
    var area = Screen.PrimaryScreen.WorkingArea;
    Location = area.Location;
    if (dpi == null) { x *= Zoom; y *= Zoom; }
    float was = (dpi ?? 96) / 96, edge = 80 * Zoom;
    bool seen = x != null && y != null && w > 0 && h > 0 && Screen.AllScreens.Select(s => s.WorkingArea).Any(a => x < a.Right - edge && x + w * Zoom / was > a.X + edge && y >= a.Y - 10 && y < a.Bottom - edge);
    if (seen) Location = new Point((int)x, (int)y);   // first, so Zoom is that screen's
    float grow = Zoom / was;
    MinimumSize = new Size((int)(420 * Zoom), (int)(560 * Zoom));
    Size = new Size((int)Math.Round(w * grow ?? Math.Min(1280 * Zoom, area.Width)), (int)Math.Round(h * grow ?? Math.Min(800 * Zoom, area.Height)));
    if (!seen) Location = new Point(area.X + (area.Width - Width) / 2, area.Y + (area.Height - Height) / 2);
    startMax = t.Contains("\"max\":true");
  }

  // Until the page has drawn, the window is open but cloaked: WebView2 does not draw in a hidden window.
  void Cloak(int on) { DwmSetWindowAttribute(Handle, 13, ref on, 4); }
  void Reveal() { if (ready) return; ready = true; Cloak(0); Forward(); if (view != null) view.MoveFocus(CoreWebView2MoveFocusReason.Programmatic); }

  void Forward() {
    if (!ready) return;
    if (WindowState == FormWindowState.Minimized) ShowWindow(Handle, 9);
    if (!SetForegroundWindow(Handle)) { keybd_event(0, 0, 2, 0); SetForegroundWindow(Handle); }   // Windows only allows this after some input
  }

  void Fit() { if (view != null && WindowState != FormWindowState.Minimized) view.Bounds = ClientRectangle; }
  protected override void OnResize(EventArgs e) { base.OnResize(e); if (WindowState != FormWindowState.Minimized) max = WindowState == FormWindowState.Maximized; Fit(); }
  protected override void OnShown(EventArgs e) { base.OnShown(e); if (startMax) WindowState = FormWindowState.Maximized; Open(); }
  protected override void OnGotFocus(EventArgs e) { base.OnGotFocus(e); if (view != null) view.MoveFocus(CoreWebView2MoveFocusReason.Programmatic); }

  protected override void OnFormClosing(FormClosingEventArgs e) {
    base.OnFormClosing(e);
    var b = WindowState == FormWindowState.Normal ? Bounds : RestoreBounds;
    try { File.WriteAllText(Spot, string.Format("{{\"x\":{0},\"y\":{1},\"width\":{2},\"height\":{3},\"dpi\":{4},\"max\":{5}}}", b.X, b.Y, b.Width, b.Height, GetDpiForWindow(Handle), max ? "true" : "false")); } catch (Exception) { }
  }
  protected override void OnFormClosed(FormClosedEventArgs e) { var v = view; view = null; if (v != null) v.Close(); base.OnFormClosed(e); }

  void Dark() { int on = 0.Equals(Registry.GetValue(@"HKEY_CURRENT_USER\Software\Microsoft\Windows\CurrentVersion\Themes\Personalize", "AppsUseLightTheme", 1)) ? 1 : 0; DwmSetWindowAttribute(Handle, 20, ref on, 4); }

  protected override void OnHandleCreated(EventArgs e) {
    for (int i = 0; i < 2; i++) { int size = (int)((i + 1) * 16 * Zoom); icons[i] = LoadImage(GetModuleHandle(null), (IntPtr)32512, 1, size, size, 0); }
    base.OnHandleCreated(e); Dark(); Cloak(1); Place();
  }

  protected override void WndProc(ref Message m) {
    if (m.Msg == 0x80 && (long)m.WParam < 2) m.LParam = icons[(int)m.WParam];   // WM_SETICON: the exe's own sharp icons
    if (m.Msg == 0x1A) Dark();                                                   // WM_SETTINGCHANGE
    if (m.Msg == 0x3 && view != null) view.NotifyParentWindowPositionChanged();   // WM_MOVE
    base.WndProc(ref m);
    if (m.Msg == 0x2E0 && ready) {                                                // WM_DPICHANGED: moved to a screen with another scale
      var r = (RECT)Marshal.PtrToStructure(m.LParam, typeof(RECT));
      MinimumSize = new Size((int)(420 * Zoom), (int)(560 * Zoom));
      SetWindowPos(Handle, IntPtr.Zero, r.L, r.T, r.R - r.L, r.B - r.T, 0x14);
    }
  }

  // ---------- page ----------
  static Task<CoreWebView2Environment> Engine() {
    var scheme = new CoreWebView2CustomSchemeRegistration("planner") { TreatAsSecure = true, HasAuthorityComponent = true };
    var extra = string.IsNullOrEmpty(Test) ? "" : " " + Environment.GetEnvironmentVariable("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS");   // for test.ps1: WebView2 ignores it once an app sets its own
    return CoreWebView2Environment.CreateAsync(null, Data, new CoreWebView2EnvironmentOptions(Flags + extra, null, null, false, new List<CoreWebView2CustomSchemeRegistration> { scheme }));
  }

  async void Open() {
    try {
      env = await (starting ?? Engine()); starting = null;
      view = await env.CreateCoreWebView2ControllerAsync(Handle);
      view.DefaultBackgroundColor = BackColor; Fit();
      var web = view.CoreWebView2; var bridge = web.AddScriptToExecuteOnDocumentCreatedAsync(Bridge); var set = web.Settings;
      set.AreBrowserAcceleratorKeysEnabled = set.AreDefaultContextMenusEnabled = set.AreDevToolsEnabled = set.IsStatusBarEnabled = set.IsZoomControlEnabled = set.IsPinchZoomEnabled = false;
      set.IsSwipeNavigationEnabled = set.IsGeneralAutofillEnabled = set.IsPasswordAutosaveEnabled = set.IsReputationCheckingRequired = false;
      web.AddWebResourceRequestedFilter("planner:*", CoreWebView2WebResourceContext.All);
      web.WebResourceRequested += (s, e) => e.Response = Serve(e.Request.Uri);
      web.NavigationStarting += (s, e) => e.Cancel = !e.Uri.StartsWith(Origin);
      web.NewWindowRequested += (s, e) => { e.Handled = true; if (e.Uri.StartsWith("https:")) Process.Start(e.Uri); };
      web.PermissionRequested += (s, e) => e.State = CoreWebView2PermissionState.Deny;
      web.DocumentTitleChanged += (s, e) => Text = web.DocumentTitle;
      web.WebMessageReceived += (s, e) => { if (e.Source.StartsWith(Origin)) { var t = e.TryGetWebMessageAsString(); BeginInvoke((Action)(() => Answer(t))); } };
      web.NavigationCompleted += async (s, e) => { await Task.Delay(e.IsSuccess ? 1000 : 0); Reveal(); };   // in case 'drawn' never comes
      web.ProcessFailed += (s, e) => {
        if (++crashes > 3) return;
        if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessExited) web.Reload();
        if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.BrowserProcessExited) { view = null; Open(); }
      };
      await bridge;
      web.Navigate(Origin + "index.html");
    } catch (WebView2RuntimeNotFoundException) {
      Cloak(0);   // or the message would be invisible too
      if (MessageBox.Show("Lily Planner needs a free part of Windows from Microsoft called WebView2, and it is missing on this computer.\n\nChoose OK to open Microsoft's download page. Install it, then open Lily Planner again. Your plans are safe.", "Lily Planner", MessageBoxButtons.OKCancel, MessageBoxIcon.Information) == DialogResult.OK) Process.Start(Runtime);
      Application.Exit();
    } catch (Exception e) {
      if (IsDisposed || Disposing) return;   // closed while it was still opening
      Cloak(0);
      MessageBox.Show("Lily Planner could not open. Your plans are safe. Please restart the computer and try again.\n\n" + e.Message, "Lily Planner", MessageBoxButtons.OK, MessageBoxIcon.Warning);
      Application.Exit();
    }
  }

  void Answer(string message) {
    var m = message.Split(new[] { '\n' }, 4); string ok = "0", error = "";
    if (m[1] == "drawn") { Reveal(); return; }
    try { if (m[1] == "save") ok = Save(m[2], m[3]) ? "1" : "0"; else if (m[1] == "notify") Notify(m[3]); } catch (Exception e) { if (m[1] == "save") error = e.Message.Replace("\n", " "); }
    if (view != null && !IsDisposed) view.CoreWebView2.PostWebMessageAsString(m[0] + "\n" + ok + "\n" + error);
  }

  bool Save(string name, string data) {
    name = string.Join("_", name.Split('/', '\\').Last().Split(Path.GetInvalidFileNameChars()));
    using (var d = new SaveFileDialog { FileName = name, InitialDirectory = Folder(Environment.SpecialFolder.MyDocuments), Filter = "All Files (*.*)|*.*", RestoreDirectory = true }) {
      if (d.ShowDialog(this) != DialogResult.OK) return false;
      File.WriteAllText(d.FileName, data); return true;
    }
  }

  void Notify(string body) {
    // Lets Windows show it under the app's name and picture, whichever shortcut she opened.
    var icon = Path.Combine(Data, "icon.png"); if (!File.Exists(icon)) using (var i = Icon.FromHandle(LoadImage(GetModuleHandle(null), (IntPtr)32512, 1, 128, 128, 0))) using (var b = i.ToBitmap()) b.Save(icon);
    using (var k = Registry.CurrentUser.CreateSubKey(@"Software\Classes\AppUserModelId\" + Id)) { k.SetValue("DisplayName", "Lily Planner"); k.SetValue("IconUri", icon); }
    var x = ToastNotificationManager.GetTemplateContent(ToastTemplateType.ToastText02); var t = x.GetElementsByTagName("text");
    t[0].InnerText = "Lily Planner"; t[1].InnerText = body.Substring(0, Math.Min(300, body.Length));
    toast = new ToastNotification(x); toast.Activated += (s, e) => BeginInvoke((Action)Forward);
    ToastNotificationManager.CreateToastNotifier(Id).Show(toast);
  }

  // ---------- files ----------
  static readonly Assembly Me = Assembly.GetExecutingAssembly();
  static readonly Dictionary<string, string> Types = new Dictionary<string, string> { { ".html", "text/html; charset=utf-8" }, { ".js", "text/javascript; charset=utf-8" }, { ".css", "text/css; charset=utf-8" }, { ".json", "application/json; charset=utf-8" }, { ".woff2", "font/woff2" }, { ".png", "image/png" }, { ".jpg", "image/jpeg" }, { ".svg", "image/svg+xml" } };

  // Only names on a list are ever served (the exe's own resources, or OldFiles), so no path can reach anything else.
  CoreWebView2WebResourceResponse Serve(string url) {
    Stream body = null; string path = "", type;
    try {
      if (url.StartsWith(Origin)) path = Uri.UnescapeDataString(url.Substring(Origin.Length).Split('?', '#')[0]);
      if (path == "old/list.json") { var all = OldFiles(); if (all.Count > 0) body = new MemoryStream(Encoding.UTF8.GetBytes("[" + string.Join(",", all.Select(f => "{\"path\":\"" + f.Key + "\",\"size\":" + f.Value + "}")) + "]")); }
      else if (path.StartsWith("old/")) { if (OldFiles().ContainsKey(path.Substring(4))) body = new MemoryStream(Bytes(Path.Combine(Old, path.Substring(4)))); }
      else body = Me.GetManifestResourceStream("planner/" + path);
    } catch (Exception) { }
    if (body == null) return env.CreateWebResourceResponse(null, 404, "Not found", "");
    if (path.StartsWith("old/") && path != "old/list.json" || !Types.TryGetValue(Path.GetExtension(path), out type)) type = "application/octet-stream";
    return env.CreateWebResourceResponse(body, 200, "OK", "Content-Type: " + type + "\nCache-Control: no-store");
  }

  static Dictionary<string, long> OldFiles() {
    var all = new Dictionary<string, long>();
    if (string.IsNullOrEmpty(Old) || !Directory.Exists(Old)) return all;
    var todo = new Stack<DirectoryInfo>(); var root = new DirectoryInfo(Path.GetFullPath(Old)); var db = new DirectoryInfo(Path.Combine(root.FullName, "IndexedDB"));
    todo.Push(new DirectoryInfo(Path.Combine(root.FullName, "Local Storage", "leveldb")));
    if (db.Exists) foreach (var d in db.GetDirectories("planner_lily*")) todo.Push(d);
    while (todo.Count > 0) {
      var d = todo.Pop(); if (!d.Exists || (d.Attributes & FileAttributes.ReparsePoint) != 0) continue;
      foreach (var f in d.GetFiles()) if ((f.Attributes & FileAttributes.ReparsePoint) == 0) all[f.FullName.Substring(root.FullName.TrimEnd('\\').Length + 1).Replace('\\', '/')] = f.Length;
      foreach (var sub in d.GetDirectories()) todo.Push(sub);
    }
    return all;
  }

  // Reads without locking the file for anyone else.
  static byte[] Bytes(string file) { using (var f = new FileStream(file, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete)) using (var m = new MemoryStream()) { f.CopyTo(m); return m.ToArray(); } }
  static string Folder(Environment.SpecialFolder f) { return Environment.GetFolderPath(f); }
  static string Hash(string s) { ulong h = 14695981039346656037; foreach (var c in s) h = unchecked((h ^ c) * 1099511628211); return h.ToString("x"); }

  // ---------- Windows ----------
  [StructLayout(LayoutKind.Sequential)] class RECT { public int L = 0, T = 0, R = 0, B = 0; }
  [DllImport("shell32", CharSet = CharSet.Unicode)] static extern int SetCurrentProcessExplicitAppUserModelID(string id);
  [DllImport("user32")] static extern bool AllowSetForegroundWindow(int pid);
  [DllImport("user32")] static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32")] static extern bool ShowWindow(IntPtr h, int how);
  [DllImport("user32")] static extern void keybd_event(byte key, byte scan, int flags, int extra);
  [DllImport("user32")] static extern uint GetDpiForWindow(IntPtr h);
  [DllImport("user32")] static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int w, int t, int flags);
  [DllImport("user32", CharSet = CharSet.Unicode)] static extern IntPtr LoadImage(IntPtr module, IntPtr name, int type, int w, int h, int flags);
  [DllImport("kernel32", CharSet = CharSet.Unicode)] static extern IntPtr GetModuleHandle(string name);
  [DllImport("dwmapi")] static extern int DwmSetWindowAttribute(IntPtr h, int what, ref int value, int size);
}
