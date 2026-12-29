// The mouse for test.sh. hand wait <seconds> | where | click x y | double x y | drag x y dx dy   (points from the window's top left)
import AppKit
let a = CommandLine.arguments, n = a.dropFirst(2).map { Double($0)! }
func window() -> CGRect? {
    for w in CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as! [[String: Any]] where w[kCGWindowOwnerName as String] as? String == "Lily Planner" && w[kCGWindowLayer as String] as? Int == 0 {
        if let r = CGRect(dictionaryRepresentation: w[kCGWindowBounds as String] as! CFDictionary), r.width > 300 { return r }
    }
    return nil
}
func mouse(_ t: CGEventType, _ p: CGPoint, _ clicks: Int64 = 1) { let e = CGEvent(mouseEventSource: nil, mouseType: t, mouseCursorPosition: p, mouseButton: .left)!; e.setIntegerValueField(.mouseEventClickState, value: clicks); e.post(tap: .cghidEventTap); usleep(40000) }
if a[1] == "wait" { let end = Date() + n[0]; while window() == nil { if Date() > end { print("no window"); exit(1) }; usleep(5000) } }
guard let w = window() else { print("no window"); exit(1) }
if ["wait", "where"].contains(a[1]) { print(Int(w.minX), Int(w.minY), Int(w.width), Int(w.height)); exit(0) }
let p = CGPoint(x: w.minX + n[0], y: w.minY + n[1]); mouse(.mouseMoved, p)
for i in 1...(a[1] == "double" ? 2 : 1) {
    mouse(.leftMouseDown, p, Int64(i))
    if a[1] == "drag" { usleep(300000); for k in 1...20 { mouse(.leftMouseDragged, CGPoint(x: p.x + n[2] * Double(k) / 20, y: p.y + n[3] * Double(k) / 20)) }; mouse(.leftMouseUp, CGPoint(x: p.x + n[2], y: p.y + n[3])) } else { mouse(.leftMouseUp, p, Int64(i)) }
}
