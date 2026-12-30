// Lily Planner for Mac: one window showing the planner in the browser engine that is already part of macOS.
import AppKit
import UniformTypeIdentifiers
import UserNotifications
import WebKit

let env = ProcessInfo.processInfo.environment, files = FileManager.default
let old = URL(fileURLWithPath: env["LILY_OLD"] ?? (env["LILY_DATA"] != nil ? "/var/empty" : String(cString: getpwuid(getuid()).pointee.pw_dir) + "/Library/Application Support/Lily Planner"))
// macOS puts everything an app saves under its home folder, so tests only need a different home.
if let home = env["LILY_DATA"] { try? files.createDirectory(atPath: home, withIntermediateDirectories: true); setenv("CFFIXED_USER_HOME", home, 1) }
let data = files.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("com.lilyplanner.app")
let planner = Bundle.main.resourceURL!.appendingPathComponent("planner")
let key = "lily-planner-2027"

/// Answers planner://lily/... from inside the app, plus /old/ (the Electron version's saved plans, only ever read) and /backup/.
final class Files: NSObject, WKURLSchemeHandler {
    func oldFiles() -> [[String: Any]] {
        let databases = ((try? files.contentsOfDirectory(atPath: old.path + "/IndexedDB")) ?? []).filter { $0.hasPrefix("planner_lily") }.map { "IndexedDB/" + $0 }
        return (["Local Storage/leveldb"] + databases).flatMap { dir in ((try? files.subpathsOfDirectory(atPath: old.path + "/" + dir)) ?? []).map { dir + "/" + $0 } }.sorted().compactMap {
            guard let a = try? files.attributesOfItem(atPath: old.path + "/" + $0), a[.type] as? FileAttributeType == .typeRegular else { return nil }
            return ["path": $0, "size": a[.size] ?? 0]
        }
    }
    func body(_ path: String) -> Data? {
        if path == "old/list.json" { let list = oldFiles(); return list.isEmpty ? nil : try? JSONSerialization.data(withJSONObject: list) }
        if path.hasPrefix("old/") { let name = String(path.dropFirst(4)); return oldFiles().contains { $0["path"] as? String == name } ? try? Data(contentsOf: old.appendingPathComponent(name)) : nil }
        if path == "backup/plans.json" || path == "backup/pics.json" { return try? Data(contentsOf: data.appendingPathComponent(path)) }
        return path.split(separator: "/").contains("..") ? nil : try? Data(contentsOf: planner.appendingPathComponent(path))
    }
    func webView(_ web: WKWebView, start task: WKURLSchemeTask) {
        let url = task.request.url!, path = String(url.path(percentEncoded: false).dropFirst()), found = url.host == "lily" ? body(path) : nil
        let types = ["html": "text/html; charset=utf-8", "js": "text/javascript; charset=utf-8", "css": "text/css; charset=utf-8", "json": "application/json", "woff2": "font/woff2", "png": "image/png", "jpg": "image/jpeg", "svg": "image/svg+xml"]
        let type = found == nil ? "text/plain" : path.hasPrefix("old/") && path != "old/list.json" ? nil : types[url.pathExtension]
        task.didReceive(HTTPURLResponse(url: url, statusCode: found == nil ? 404 : 200, httpVersion: "HTTP/1.1", headerFields: ["Content-Type": type ?? "application/octet-stream", "Content-Length": String(found?.count ?? 9), "Cache-Control": "no-store"])!)
        task.didReceive(found ?? Data("Not found".utf8)); task.didFinish()
    }
    func webView(_ web: WKWebView, stop task: WKURLSchemeTask) { }
}

/// macOS beeps at every key the page does not use. The planner never did.
final class Window: NSWindow { override func noResponder(for selector: Selector) { } }

@MainActor final class App: NSObject, NSApplicationDelegate, NSWindowDelegate, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandlerWithReply, UNUserNotificationCenterDelegate {
    var win: Window!, web: WKWebView!, normal = NSRect.zero, press: NSEvent?, picsSeen = "", plansSeen = "", awake: NSObjectProtocol?, term: DispatchSourceSignal?
    var full: Bool { win.styleMask.contains(.fullScreen) }

    func applicationDidFinishLaunching(_: Notification) {
        if env["LILY_DATA"] == nil, let twin = NSRunningApplication.runningApplications(withBundleIdentifier: Bundle.main.bundleIdentifier!).first(where: { $0 != .current }) { twin.activate(options: .activateAllWindows); exit(0) }
        try? files.createDirectory(at: data.appendingPathComponent("backup"), withIntermediateDirectories: true)
        awake = ProcessInfo.processInfo.beginActivity(options: .userInitiatedAllowingIdleSystemSleep, reason: "Study timer and reminders")
        // The installer closes a running copy with SIGTERM: leave properly, so the last change is saved.
        signal(SIGTERM, SIG_IGN); term = DispatchSource.makeSignalSource(signal: SIGTERM, queue: .main); term!.setEventHandler { self.leave() }; term!.resume()
        UserDefaults.standard.register(defaults: ["WebContinuousSpellCheckingEnabled": true, "WebAutomaticQuoteSubstitutionEnabled": false, "WebAutomaticDashSubstitutionEnabled": false, "WebAutomaticTextReplacementEnabled": false, "WebAutomaticSpellingCorrectionEnabled": false])
        UNUserNotificationCenter.current().delegate = self
        NSWindow.allowsAutomaticWindowTabbing = false
        NSApp.mainMenu = menus()

        let c = WKWebViewConfiguration()
        c.setURLSchemeHandler(Files(), forURLScheme: "planner")
        c.mediaTypesRequiringUserActionForPlayback = []
        c.preferences.tabFocusesLinks = true
        c.preferences.javaScriptCanOpenWindowsAutomatically = true
        if #available(macOS 14, *) { c.preferences.inactiveSchedulingPolicy = .none }
        off(c.preferences, "HiddenPageDOMTimerThrottlingEnabled"); off(c.preferences, "PageVisibilityBasedProcessSuppressionEnabled")
        off(c.websiteDataStore, "ResourceLoadStatisticsEnabled")          // tracking prevention, which may clear a page's saved data
        c.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "lily")
        c.userContentController.addUserScript(WKUserScript(source: try! String(contentsOf: Bundle.main.url(forResource: "bridge", withExtension: "js")!, encoding: .utf8), injectionTime: .atDocumentStart, forMainFrameOnly: true))
        web = WKWebView(frame: .zero, configuration: c)
        web.navigationDelegate = self; web.uiDelegate = self; web.allowsLinkPreview = false
        web.setValue(false, forKey: "drawsBackground")

        win = Window(contentRect: .zero, styleMask: [.titled, .closable, .miniaturizable, .resizable, .fullSizeContentView], backing: .buffered, defer: false)
        win.title = "Lily Planner"; win.titleVisibility = .hidden; win.titlebarAppearsTransparent = true
        win.backgroundColor = NSColor(srgbRed: 0xf9 / 255, green: 0xd3 / 255, blue: 0xda / 255, alpha: 1)
        win.isReleasedWhenClosed = false; win.isRestorable = false; win.minSize = NSSize(width: 420, height: 560)
        win.contentView = web; win.delegate = self; place()
        NSEvent.addLocalMonitorForEvents(matching: .leftMouseDown) { self.press = $0; return $0 }
        Timer.scheduledTimer(withTimeInterval: 300, repeats: true) { _ in Task { @MainActor in await self.backUp() } }
        web.load(URLRequest(url: URL(string: "planner://lily/index.html")!))
    }
    /// Switches off a WebKit setting that has no public name, if this macOS still has it.
    func off(_ o: NSObject, _ name: String) { if o.responds(to: Selector(("_set\(name):"))) { o.setValue(false, forKey: name.prefix(1).lowercased() + name.dropFirst()) } }

    // ---- window ----
    /// window.json has the same shape as the Electron version's, measured from the top left of the main screen.
    func place() {
        let read = { (u: URL) in (try? Data(contentsOf: u)).flatMap { try? JSONSerialization.jsonObject(with: $0) as? [String: Any] } }
        let b = read(data.appendingPathComponent("window.json")) ?? read(old.appendingPathComponent("window.json")) ?? [:], n = { (k: String) in b[k] as? Double }
        let main = NSScreen.screens.first, area = main?.visibleFrame.size ?? NSSize(width: 1280, height: 800)
        var f = NSRect(x: 0, y: 0, width: n("width") ?? min(1280, area.width), height: n("height") ?? min(800, area.height))
        if let x = n("x"), let y = n("y") { f.origin = NSPoint(x: x, y: (main?.frame.height ?? 0) - y - f.height) }
        win.setFrame(f, display: false)
        if n("x") == nil || !NSScreen.screens.contains(where: { let a = $0.visibleFrame; return f.minX < a.maxX - 80 && f.maxX > a.minX + 80 && f.maxY <= a.maxY + 10 && f.maxY > a.minY + 80 }) { win.center() }
        normal = win.frame; web.pageZoom = n("zoom") ?? 1
        if b["max"] as? Bool == true { win.zoom(nil) }
    }
    func remember() {
        let max = win.isZoomed && !full, f = max || full ? normal : win.frame, top = NSScreen.screens.first?.frame.height ?? 0
        let b: [String: Any] = ["x": f.minX, "y": top - f.maxY, "width": f.width, "height": f.height, "max": max, "zoom": web.pageZoom]
        try? JSONSerialization.data(withJSONObject: b).write(to: data.appendingPathComponent("window.json"), options: .atomic)
    }
    /// Puts the three window buttons at 20, 19 from the top left, where the planner leaves room for them.
    func lights() {
        let b = [.closeButton, .miniaturizeButton, .zoomButton].compactMap { win.standardWindowButton($0) }
        guard !full, b.count == 3, let bar = b[0].superview?.superview else { return }
        let h = b[0].frame.height + 38, gap = b[1].frame.minX - b[0].frame.minX
        bar.frame = NSRect(x: 0, y: win.frame.height - h, width: win.frame.width, height: h)
        for (i, v) in b.enumerated() { v.setFrameOrigin(NSPoint(x: 20 + CGFloat(i) * gap, y: 19)) }
    }
    func windowShouldZoom(_: NSWindow, toFrame: NSRect) -> Bool { if !win.isZoomed { normal = win.frame }; return true }
    func windowWillEnterFullScreen(_: Notification) { if !win.isZoomed { normal = win.frame } }
    func windowDidExitFullScreen(_: Notification) { lights() }
    func windowDidResize(_: Notification) { lights() }
    func windowDidBecomeKey(_: Notification) { lights() }
    /// Behind other windows nobody sees the bear and the lights, but macOS would go on animating them. Hold them still there; the page and its timers go on.
    func windowDidChangeOcclusionState(_: Notification) {
        let seen = win.occlusionState.contains(.visible); web.layer?.speed = seen ? 1 : 0; web.layer?.timeOffset = seen ? 0 : CACurrentMediaTime()
    }
    func front() { win.makeKeyAndOrderFront(nil); NSApp.activate(ignoringOtherApps: true) }
    func applicationShouldTerminateAfterLastWindowClosed(_: NSApplication) -> Bool { true }
    func applicationSupportsSecureRestorableState(_: NSApplication) -> Bool { true }
    func applicationDidResignActive(_: Notification) { Task { await backUp() } }
    /// While macOS waits for the answer below, nothing else runs on the main queue if the question came from there. So ask from the run loop.
    func leave() { if let sheet = win.attachedSheet { win.endSheet(sheet) }; NSApp.perform(#selector(NSApplication.terminate), with: nil, afterDelay: 0) }
    /// WebKit writes changes to disk up to half a second late, so go out of sight at once but wait for that before leaving.
    func applicationShouldTerminate(_: NSApplication) -> NSApplication.TerminateReply {
        remember(); win.orderOut(nil)
        Task { async let b: () = backUp(); try? await Task.sleep(nanoseconds: 700_000_000); await b; NSApp.reply(toApplicationShouldTerminate: true) }
        DispatchQueue.global().asyncAfter(deadline: .now() + 3) { exit(0) }
        return .terminateLater
    }

    // ---- a second copy of the plans, which bridge.js puts back if WebKit ever clears its own ----
    func backUp() async {
        let js = """
        const s = localStorage.getItem(key); if (!s || localStorage.getItem(key + '-pics') || !(await indexedDB.databases()).some(d => d.name === key)) return [s, null, null];
        const wait = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }), db = await wait(indexedDB.open(key));
        try { const o = db.transaction('pics').objectStore('pics'), [k, v] = await Promise.all([wait(o.getAllKeys()), wait(o.getAll())]), sign = k.map((n, i) => n + ':' + v[i].length + ':' + v[i].slice?.(-24)).join();
          return [s, sign, sign === seen ? null : JSON.stringify(Object.fromEntries(k.map((n, i) => [n, v[i]])))]; } finally { db.close(); }
        """
        guard let r = try? await web.callAsyncJavaScript(js, arguments: ["key": key, "seen": picsSeen], in: nil, contentWorld: .page) as? [Any] else { return }
        let keep = { (text: String, name: String) in (try? Data(text.utf8).write(to: data.appendingPathComponent("backup/" + name), options: .atomic)) != nil }
        if let s = r[0] as? String, s != plansSeen, keep(s, "plans.json") { plansSeen = s }
        if let p = r[2] as? String, let sign = r[1] as? String, keep(p, "pics.json") { picsSeen = sign }
    }

    // ---- what the page asks for (bridge.js) ----
    func userContentController(_: WKUserContentController, didReceive m: WKScriptMessage) async -> (Any?, String?) {
        guard m.frameInfo.isMainFrame, m.frameInfo.securityOrigin.protocol == "planner", let a = m.body as? [String], a.count == 3 else { return (false, nil) }
        switch a[0] {
        case "save":
            let p = NSSavePanel(); p.directoryURL = files.urls(for: .documentDirectory, in: .userDomainMask).first; p.nameFieldStringValue = (a[1] as NSString).lastPathComponent; p.isExtensionHidden = false
            guard await p.beginSheetModal(for: win) == .OK, let u = p.url else { return (false, nil) }
            do { try Data(a[2].utf8).write(to: u); return (true, nil) } catch { return (nil, error.localizedDescription) }
        case "badge": NSApp.dockTile.badgeLabel = a[1].isEmpty ? nil : a[1]; return (true, nil)
        case "notify":
            let n = UNMutableNotificationContent(), center = UNUserNotificationCenter.current(); n.title = "Lily Planner"; n.body = a[1]; n.sound = .default
            Task { if (try? await center.requestAuthorization(options: [.alert, .sound, .badge])) == true { try? await center.add(UNNotificationRequest(identifier: UUID().uuidString, content: n, trigger: nil)) } }
        case "drag":
            guard let press else { break }
            if press.clickCount < 2 { RunLoop.main.perform { if NSEvent.pressedMouseButtons & 1 == 1 { self.win.performDrag(with: press) } }; break }
            switch UserDefaults.standard.string(forKey: "AppleActionOnDoubleClick") { case "None": break; case "Minimize": win.miniaturize(nil); default: win.zoom(nil) }
        default: break
        }
        return (nil, nil)
    }
    func userNotificationCenter(_: UNUserNotificationCenter, willPresent _: UNNotification) async -> UNNotificationPresentationOptions { [.banner, .list, .sound] }
    func userNotificationCenter(_: UNUserNotificationCenter, didReceive _: UNNotificationResponse) async { front() }

    // ---- page ----
    /// The page has arrived and is about to be drawn, which is also when the Electron version showed its window.
    func webView(_: WKWebView, didCommit _: WKNavigation!) { if !win.isVisible { win.makeFirstResponder(web); front(); lights() } }
    func webView(_: WKWebView, didFinish _: WKNavigation!) { test() }
    func webViewWebContentProcessDidTerminate(_: WKWebView) { web.reload() }
    func webView(_: WKWebView, decidePolicyFor a: WKNavigationAction) async -> WKNavigationActionPolicy {
        let u = a.request.url!; if u.absoluteString.hasPrefix("planner://lily/") { return .allow }
        if a.navigationType == .linkActivated && a.targetFrame != nil { outside(u) }
        return a.targetFrame == nil ? .allow : .cancel                    // a new window goes on to createWebViewWith
    }
    func webView(_: WKWebView, createWebViewWith _: WKWebViewConfiguration, for a: WKNavigationAction, windowFeatures _: WKWindowFeatures) -> WKWebView? { outside(a.request.url); return nil }
    func outside(_ u: URL?) { if let u, u.scheme == "https" { NSWorkspace.shared.open(u) } }
    func webView(_: WKWebView, runOpenPanelWith q: WKOpenPanelParameters, initiatedByFrame _: WKFrameInfo) async -> [URL]? {
        let p = NSOpenPanel(); p.allowsMultipleSelection = q.allowsMultipleSelection
        if q.responds(to: Selector(("_allowedFileExtensions"))), let e = q.value(forKey: "_allowedFileExtensions") as? [String] { p.allowedContentTypes = e.compactMap { UTType(filenameExtension: $0) } }
        return await p.beginSheetModal(for: win) == .OK ? p.urls : nil
    }

    // ---- menus ----
    @objc func zoomIn() { web.pageZoom = min(web.pageZoom * 1.2.squareRoot(), 5) }
    @objc func zoomOut() { web.pageZoom = max(web.pageZoom / 1.2.squareRoot(), 0.25) }
    @objc func zoomReset() { web.pageZoom = 1 }
    func menus() -> NSMenu {
        let bar = NSMenu()
        func menu(_ title: String, _ items: [(String, String, String)?]) -> NSMenu {
            let m = NSMenu(title: title), top = NSMenuItem(); top.submenu = m; bar.addItem(top)
            for i in items { if let (name, action, k) = i { m.addItem(withTitle: name, action: Selector((action)), keyEquivalent: k) } else { m.addItem(.separator()) } }
            return m
        }
        let app = menu("Lily Planner", [("About Lily Planner", "orderFrontStandardAboutPanel:", ""), nil, ("Services", "", ""), nil, ("Hide Lily Planner", "hide:", "h"), ("Hide Others", "hideOtherApplications:", "h"), ("Show All", "unhideAllApplications:", ""), nil, ("Quit Lily Planner", "terminate:", "q")])
        NSApp.servicesMenu = NSMenu(); app.items[2].submenu = NSApp.servicesMenu; app.items[5].keyEquivalentModifierMask = [.command, .option]
        let edit = menu("Edit", [("Undo", "undo:", "z"), ("Redo", "redo:", "Z"), nil, ("Cut", "cut:", "x"), ("Copy", "copy:", "c"), ("Paste", "paste:", "v"), ("Paste and Match Style", "pasteAsPlainText:", "v"), ("Delete", "delete:", ""), ("Select All", "selectAll:", "a")])
        edit.items[6].keyEquivalentModifierMask = [.command, .option, .shift]
        let view = menu("View", [("Actual Size", "zoomReset", "0"), ("Zoom In", "zoomIn", "+"), ("Zoom In", "zoomIn", "="), ("Zoom Out", "zoomOut", "-"), nil, ("Toggle Full Screen", "toggleFullScreen:", "f")])
        view.items[2].isHidden = true; view.items[2].allowsKeyEquivalentWhenHidden = true; view.items[5].keyEquivalentModifierMask = [.command, .control]
        NSApp.windowsMenu = menu("Window", [("Minimize", "performMiniaturize:", "m"), ("Zoom", "performZoom:", ""), nil, ("Bring All to Front", "arrangeInFront:", "")])
        return bar
    }

    /// For test.sh: runs a script in the page and writes down its answer. Needs LILY_DATA, so it can never touch real plans.
    func test() {
        guard let home = env["LILY_DATA"], let js = env["LILY_TEST"].flatMap({ try? String(contentsOfFile: $0, encoding: .utf8) }) else { return }
        Task {
            guard try await web.evaluateJavaScript("typeof S !== 'undefined'") as? Bool == true else { return }   // still bringing old plans over: the page reloads and this runs again
            files.createFile(atPath: home + "/ready", contents: nil)
            var out: Any; do { out = try await web.callAsyncJavaScript(js, arguments: [:], in: nil, contentWorld: .page) ?? "" } catch { out = "\(error)" }
            if let png = try? await web.takeSnapshot(configuration: nil).tiffRepresentation { try? NSBitmapImageRep(data: png)?.representation(using: .png, properties: [:])?.write(to: URL(fileURLWithPath: home + "/test.png")) }
            try? JSONSerialization.data(withJSONObject: out, options: [.fragmentsAllowed, .sortedKeys]).write(to: URL(fileURLWithPath: home + "/test.json"))
            leave()
        }
    }
}
let app = MainActor.assumeIsolated { App() }
NSApplication.shared.delegate = app
NSApplication.shared.setActivationPolicy(.regular)
NSApplication.shared.run()
