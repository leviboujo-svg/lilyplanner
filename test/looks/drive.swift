// Lets shoot.mjs drive the real Mac app: one JSON list of words per line in, one JSON answer per line out. mac.sh compiles this into a test copy of the app.
import AppKit
import WebKit
@MainActor var loaded: CheckedContinuation<Void, Never>?, driving = false, held = false

extension App {
    func drive() {
        loaded?.resume(); loaded = nil; if driving { return }; driving = true
        let answer = { (a: [String: Any]) in print("LILY " + String(data: try! JSONSerialization.data(withJSONObject: a), encoding: .utf8)!); fflush(stdout) }
        answer(["id": win.windowNumber, "scale": win.backingScaleFactor, "macOS": ProcessInfo.processInfo.operatingSystemVersionString, "screen": "\(win.screen?.frame ?? .zero)"])
        Thread.detachNewThread {
            while let line = readLine() { let c = try! JSONSerialization.jsonObject(with: Data(line.utf8)) as! [String]; Task { @MainActor in answer(await self.obey(c)) } }
            Task { @MainActor in exit(0) }
        }
    }
    func obey(_ c: [String]) async -> [String: Any] {
        let n = c.map { Double($0) ?? 0 }, top = NSScreen.screens[0].frame.height
        switch c[0] {
        case "run":
            do { return ["v": try await web.callAsyncJavaScript("const v = await (0, eval)(js); try { return JSON.stringify(v ?? null) } catch { return 'null' }", arguments: ["js": c[1]], in: nil, contentWorld: .page) as? String ?? "null"] } catch { return ["e": "\(error)"] }
        case "open": await withCheckedContinuation { loaded = $0; web.load(URLRequest(url: URL(string: c[1])!)) }
        case "size": win.setFrame(NSRect(x: 40, y: top - 40 - n[2], width: n[1], height: n[2]), display: true); front()
        case "mouse":                                                     // move | down | up, x, y, and whether to skip the system and hand it to the window
            let f = win.frame, p = NSPoint(x: n[2], y: f.height - n[3]), down = c[1] == "down", up = c[1] == "up"; if down { held = true }
            if c[4] == "soft" {
                let e = NSEvent.mouseEvent(with: down ? .leftMouseDown : up ? .leftMouseUp : held ? .leftMouseDragged : .mouseMoved, location: p, modifierFlags: [], timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: win.windowNumber, context: nil, eventNumber: 0, clickCount: 1, pressure: down ? 1 : 0)!
                if down || up || held { win.sendEvent(e) } else { web.mouseMoved(with: e) }
            } else { CGEvent(mouseEventSource: nil, mouseType: down ? .leftMouseDown : up ? .leftMouseUp : held ? .leftMouseDragged : .mouseMoved, mouseCursorPosition: CGPoint(x: f.minX + n[2], y: top - f.maxY + n[3]), mouseButton: .left)!.post(tap: .cghidEventTap) }
            if up { held = false }; try? await Task.sleep(nanoseconds: 40_000_000)
        case "key":
            let (code, text): (UInt16, String) = ["Tab": (48, "\t"), "Escape": (53, "\u{1b}"), "ArrowDown": (125, "\u{F701}"), "ArrowUp": (126, "\u{F700}"), "ArrowLeft": (123, "\u{F702}"), "Backspace": (51, "\u{7f}"), "Enter": (36, "\r")][c[1]] ?? (0, c[1])
            for t in [NSEvent.EventType.keyDown, .keyUp] { win.sendEvent(NSEvent.keyEvent(with: t, location: .zero, modifierFlags: [], timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: win.windowNumber, context: nil, characters: text, charactersIgnoringModifiers: text, isARepeat: false, keyCode: code)!) }
            try? await Task.sleep(nanoseconds: 60_000_000)
        case "windows":                                                   // anything the page did not draw, such as macOS's own calendar or menu
            let all = CGWindowListCopyWindowInfo([.optionOnScreenOnly], kCGNullWindowID) as? [[String: Any]] ?? []
            return ["v": all.filter { $0[kCGWindowOwnerPID as String] as? Int32 == getpid() && $0[kCGWindowNumber as String] as? Int != win.windowNumber }.map { w in "layer \(w[kCGWindowLayer as String] ?? "") \(w[kCGWindowBounds as String] ?? "")".replacingOccurrences(of: "\n", with: "") }]
        default: return ["e": "unknown " + c[0]]
        }
        return [:]
    }
}
