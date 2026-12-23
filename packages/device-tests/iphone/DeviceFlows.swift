// Replays the device-test flows on a real iPhone. Maestro drives simulators only, so
// iphone.mjs turns flows/*.yaml into a plan of the same steps and runs this test with it,
// in the genui example's native host app (examples/genui/ios), which iphone.mjs copies
// this file into for the run. See docs/contributing/device-testing.md, "On a real iPhone".
//
// The plan arrives base64-encoded in FLOW_PLAN, and the server's address in FLOW_HOST,
// FLOW_PORT and FLOW_ASSETS_PORT: xcodebuild passes each TEST_RUNNER_<name> variable to
// this process as <name>.
//
// Text matches as Maestro's does: a regular expression over the whole label, or the
// label itself.

import XCTest

private struct FlowError: Error, CustomStringConvertible {
    let description: String
}

final class DeviceFlows: XCTestCase {
    private let app = XCUIApplication()
    private let environment = ProcessInfo.processInfo.environment
    private var checkedAlerts = false

    @MainActor
    func testFlows() throws {
        continueAfterFailure = true
        guard
            let encoded = environment["FLOW_PLAN"],
            let data = Data(base64Encoded: encoded),
            let flows = try JSONSerialization.jsonObject(with: data) as? [[String: Any]]
        else {
            XCTFail("No FLOW_PLAN: run this through packages/device-tests/iphone.mjs")
            return
        }
        var failed: [String] = []
        for flow in flows {
            let name = flow["name"] as? String ?? "?"
            let steps = flow["steps"] as? [[String: Any]] ?? []
            let started = Date()
            note("FLOW START \(name)")
            do {
                try run(steps)
                note("FLOW PASS \(name) \(Int(Date().timeIntervalSince(started)))s")
            } catch {
                attach("\(name)-failure")
                note("FLOW FAIL \(name): \(error)")
                // No XCTFail here: recording an issue blocks the runner for minutes while XCTest snapshots
                // a large screen. iphone.mjs reads the FLOW lines and fails the run itself.
                failed.append(name)
            }
        }
    }

    // MARK: Steps

    /// Prints, and on a simulator (which shares this Mac's disk) also appends to FLOW_LOG, because
    /// a simulator's test runner doesn't forward its stdout to xcodebuild.
    private func note(_ line: String) {
        print(line)
        guard let path = environment["FLOW_LOG"], let data = (line + "\n").data(using: .utf8) else { return }
        if let handle = FileHandle(forWritingAtPath: path) {
            handle.seekToEndOfFile()
            handle.write(data)
            handle.closeFile()
        } else {
            FileManager.default.createFile(atPath: path, contents: data)
        }
    }

    private func run(_ steps: [[String: Any]]) throws {
        for step in steps {
            note("STEP \(step["type"] as? String ?? "?") \(step["text"] as? String ?? step["visible"] as? String ?? "")")
            try perform(step)
        }
    }

    private func perform(_ step: [String: Any]) throws {
        let type = step["type"] as? String ?? ""
        switch type {
        case "open":
            try open(bundle: step["bundle"] as? String ?? "main", screen: step["screen"] as? String, ready: step["ready"] as? String ?? "")
        case "wait":
            let timeout = seconds(step["timeout"], default: 5)
            // An optional wait is a pause that ends early if the text shows (Maestro's `optional`).
            let optional = step["optional"] as? Bool ?? false
            if let text = step["visible"] as? String {
                guard waitVisible(text, timeout: timeout) != nil || optional else {
                    throw FlowError(description: "\"\(text)\" never became visible in \(timeout)s")
                }
            } else if let text = step["notVisible"] as? String {
                guard waitGone(text, timeout: timeout) || optional else {
                    throw FlowError(description: "\"\(text)\" was still visible after \(timeout)s")
                }
            }
        case "assertVisible":
            let text = step["text"] as? String ?? ""
            guard waitVisible(text, timeout: 7, relativeTo: step) != nil else {
                throw FlowError(description: "\"\(text)\" is not visible\(describe(step))")
            }
        case "assertNotVisible":
            let text = step["text"] as? String ?? ""
            guard waitGone(text, timeout: 7, relativeTo: step) else {
                throw FlowError(description: "\"\(text)\" is visible\(describe(step))")
            }
        case "sleep":
            Thread.sleep(forTimeInterval: seconds(step["ms"], default: 1))
        case "hideKeyboard":
            // The keyboard covers the lower half: a tap above it, on the page's top edge, lets go of the field.
            if app.keyboards.count > 0 { coordinate(percent: "50%,4%").tap() }
        case "tap":
            try tap(step)
        case "longPress":
            let text = step["text"] as? String ?? ""
            guard let element = waitVisible(text, timeout: 10) else {
                throw FlowError(description: "nothing to long-press: \"\(text)\"")
            }
            center(of: element).press(forDuration: 1.5)
        case "swipe":
            try swipe(step)
        case "scrollUntilVisible":
            try scrollUntilVisible(step)
        case "input":
            // typeText with no focused field records a test failure that ends the whole run, so check first.
            try requireKeyboardFocus()
            app.typeText(step["text"] as? String ?? "")
        case "key":
            let key = step["key"] as? String ?? ""
            guard key.lowercased() == "enter" else {
                throw FlowError(description: "unsupported key \(key)")
            }
            try requireKeyboardFocus()
            app.typeText("\n")
        case "screenshot":
            attach(step["name"] as? String ?? "screenshot")
        case "retry":
            let tries = (step["maxRetries"] as? Int ?? 1) + 1
            let commands = step["commands"] as? [[String: Any]] ?? []
            var lastError: Error?
            for _ in 0..<tries {
                do {
                    try run(commands)
                    return
                } catch {
                    lastError = error
                }
            }
            throw lastError ?? FlowError(description: "retry failed")
        case "repeat":
            let commands = step["commands"] as? [[String: Any]] ?? []
            for _ in 0..<(step["times"] as? Int ?? 1) {
                if let text = step["whileNotVisible"] as? String, findVisible(text) != nil { return }
                try run(commands)
            }
        default:
            throw FlowError(description: "unsupported step \(type)")
        }
    }

    /// Launches the host app on the server's bundle: Maestro's launchApp and openLink in one.
    private func open(bundle: String, screen: String?, ready: String) throws {
        guard let host = environment["FLOW_HOST"], let port = environment["FLOW_PORT"] else {
            throw FlowError(description: "no FLOW_HOST/FLOW_PORT")
        }
        var bundlePort = port
        if bundle != "main" {
            // One port per bundle: the host always opens /main.lynx.bundle, and that port answers it with this one.
            let ports = (environment["FLOW_BUNDLE_PORTS"]?.data(using: .utf8))
                .flatMap { try? JSONSerialization.jsonObject(with: $0) as? [String: Int] } ?? [:]
            guard let own = ports[bundle] else { throw FlowError(description: "no server for the \(bundle) bundle") }
            bundlePort = String(own)
        }
        app.terminate()
        var launch = [
            "SPARKLING_DEV_SERVER_HOST": host,
            "SPARKLING_DEV_SERVER_PORT": bundlePort,
            // What Lynx Explorer gives a page and the host doesn't (DebugDevURLSupport.applyDeviceTestHooks).
            "SPARKLING_TEST_INIT_DATA": "Hello Lynx Explorer",
        ]
        // Explorer's `?screen=` on the bundle URL: the host passes it as the `screen` global prop.
        if let screen { launch["SPARKLING_TEST_SCREEN"] = screen }
        app.launchEnvironment = launch
        app.launch()
        allowLocalNetworkOnce()
        guard waitVisible(ready, timeout: 30) != nil else {
            throw FlowError(description: "the \(bundle) bundle never showed \"\(ready)\"")
        }
    }

    /// iOS asks once whether the app may reach the local network, where the server is.
    private func allowLocalNetworkOnce() {
        guard !checkedAlerts else { return }
        checkedAlerts = true
        let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        let alert = springboard.alerts.firstMatch
        if alert.waitForExistence(timeout: 3) {
            let allow = alert.buttons.matching(NSPredicate(format: "label IN %@", ["Allow", "OK"])).firstMatch
            if allow.exists { allow.tap() }
        }
    }

    private func tap(_ step: [String: Any]) throws {
        if let point = step["point"] as? String {
            if let text = step["text"] as? String {
                // Maestro: the point is a share of the element's own frame, not of the screen.
                guard let element = waitVisible(text, timeout: 10, relativeTo: step) else {
                    throw FlowError(description: "nothing to tap: \"\(text)\"\(describe(step))")
                }
                let frame = element.frame
                let parts = point.split(separator: ",").map {
                    (Double($0.trimmingCharacters(in: .whitespaces).replacingOccurrences(of: "%", with: "")) ?? 50) / 100
                }
                origin().withOffset(CGVector(dx: frame.minX + frame.width * parts[0], dy: frame.minY + frame.height * parts[1])).tap()
                return
            }
            coordinate(percent: point).tap()
            return
        }
        let optional = step["optional"] as? Bool ?? false
        if step["text"] as? String == nil, let anchor = step["below"] as? String {
            // Maestro's `below:` alone: the first thing under that text, which for a field is its native input.
            guard let element = waitInputBelow(anchor, timeout: optional ? 3 : 10) else {
                if optional { return }
                throw FlowError(description: "nothing to tap below \"\(anchor)\"")
            }
            center(of: element).tap()
            return
        }
        let text = step["text"] as? String ?? ""
        guard var element = waitVisible(text, timeout: optional ? 3 : 10, relativeTo: step) else {
            if optional { return }
            throw FlowError(description: "nothing to tap: \"\(text)\"\(describe(step))")
        }
        // A field under the keyboard (it stays up after typing in the one above) would be tapped through to a
        // key. Maestro on a taller screen never meets this: let go of the field, then find the target again.
        let keyboard = app.keyboards.firstMatch
        if keyboard.exists, keyboard.frame.contains(CGPoint(x: element.frame.midX, y: element.frame.midY)) {
            coordinate(percent: "50%,4%").tap()
            Thread.sleep(forTimeInterval: 0.6)
            if let again = waitVisible(text, timeout: 5, relativeTo: step) { element = again }
        }
        center(of: element).tap()
    }

    private func swipe(_ step: [String: Any]) throws {
        let direction = (step["direction"] as? String ?? "UP").uppercased()
        let duration = seconds(step["duration"], default: 0.4)
        let start: XCUICoordinate
        let end: XCUICoordinate
        if let from = step["start"] as? String, let to = step["end"] as? String {
            // Point to point, letting go at once, so a fast one flings.
            drag(from: coordinate(percent: from), to: coordinate(percent: to), duration: duration, hold: 0)
            return
        }
        if let from = step["from"] as? String {
            guard let element = waitVisible(from, timeout: 10) else {
                throw FlowError(description: "nothing to swipe from: \"\(from)\"")
            }
            start = center(of: element)
            let frame = element.frame
            let size = app.frame.size
            let target: CGPoint
            switch direction {
            case "RIGHT": target = CGPoint(x: size.width * 0.95, y: frame.midY)
            case "LEFT": target = CGPoint(x: size.width * 0.05, y: frame.midY)
            case "DOWN": target = CGPoint(x: frame.midX, y: size.height * 0.85)
            default: target = CGPoint(x: frame.midX, y: size.height * 0.15)
            }
            end = origin().withOffset(CGVector(dx: target.x, dy: target.y))
        } else {
            switch direction {
            case "RIGHT": (start, end) = (coordinate(percent: "20%,50%"), coordinate(percent: "80%,50%"))
            case "LEFT": (start, end) = (coordinate(percent: "80%,50%"), coordinate(percent: "20%,50%"))
            case "DOWN": (start, end) = (coordinate(percent: "50%,30%"), coordinate(percent: "50%,65%"))
            default:
                if step["scroll"] as? Bool == true {
                    // Maestro's `scroll` starts mid-screen; a list shorter than the screen would miss a lower start.
                    (start, end) = (coordinate(percent: "50%,50%"), coordinate(percent: "50%,20%"))
                } else {
                    (start, end) = (coordinate(percent: "50%,65%"), coordinate(percent: "50%,30%"))
                }
            }
        }
        drag(from: start, to: end, duration: duration)
    }

    /// Maestro's DOWN scrolls the content down, so the finger moves up.
    private func scrollUntilVisible(_ step: [String: Any]) throws {
        let text = step["element"] as? String ?? ""
        let timeout = seconds(step["timeout"], default: 20)
        let direction = (step["direction"] as? String ?? "DOWN").uppercased()
        let deadline = Date().addingTimeInterval(timeout)
        while Date() < deadline {
            if let element = findVisible(text), app.frame.contains(element.frame) { return }
            let (from, to): (String, String)
            switch direction {
            case "UP": (from, to) = ("50%,35%", "50%,60%")
            case "LEFT": (from, to) = ("30%,50%", "70%,50%")
            case "RIGHT": (from, to) = ("70%,50%", "30%,50%")
            default: (from, to) = ("50%,60%", "50%,35%")
            }
            drag(from: coordinate(percent: from), to: coordinate(percent: to), duration: 0.6)
            Thread.sleep(forTimeInterval: 0.5)
        }
        // Say what was there, if anything: an element that is on screen but not inside the app's frame
        // means its accessibility frame isn't where it's drawn.
        let seen = candidates(text).filter(isOnScreen).map { "\($0.frame)" }.joined(separator: ", ")
        let within = seen.isEmpty ? "" : " (found at \(seen), not inside the app's \(app.frame))"
        throw FlowError(description: "scrolled \(timeout)s without reaching \"\(text)\"\(within)")
    }

    /// typeText with nothing focused records a test failure that ends the whole run, so check first.
    private func hasKeyboardFocus() -> Bool {
        let focused = app.descendants(matching: .any).matching(NSPredicate(format: "hasKeyboardFocus == true"))
        let deadline = Date().addingTimeInterval(2)
        repeat {
            if focused.firstMatch.exists { return true }
            Thread.sleep(forTimeInterval: 0.3)
        } while Date() < deadline
        return false
    }

    private func requireKeyboardFocus() throws {
        guard hasKeyboardFocus() else { throw FlowError(description: "no field has keyboard focus") }
    }

    // MARK: Finding elements

    private func query(_ text: String) -> XCUIElementQuery {
        let predicate = NSPredicate(
            // Maestro matches text without regard to case.
            format: "label MATCHES[c] %@ OR label ==[c] %@ OR identifier MATCHES[c] %@ OR identifier ==[c] %@ OR value ==[c] %@",
            text, text, text, text, text)
        return app.descendants(matching: .any).matching(predicate)
    }

    private func isOnScreen(_ element: XCUIElement) -> Bool {
        guard element.exists else { return false }
        let frame = element.frame
        return !frame.isEmpty && app.frame.intersects(frame)
    }

    /// Everything that matches `text`: by label, identifier or value, and a text field's value as a pattern too
    /// (Maestro matches regexes, and a native input has no label of its own, only its value).
    private func candidates(_ text: String) -> [XCUIElement] {
        var found = query(text).allElementsBoundByIndex
        for type in [XCUIElement.ElementType.textField, .textView, .secureTextField, .searchField] {
            found += app.descendants(matching: type).matching(NSPredicate(format: "value MATCHES[c] %@", text)).allElementsBoundByIndex
        }
        return found
    }

    private func findVisible(_ text: String) -> XCUIElement? {
        candidates(text).first(where: isOnScreen)
    }

    /// A match that also lies under `below` and over `above` when the step names them.
    private func findVisible(_ text: String, relativeTo step: [String: Any]) -> XCUIElement? {
        let belowText = step["below"] as? String
        let aboveText = step["above"] as? String
        if belowText == nil, aboveText == nil { return findVisible(text) }
        let belowFrame = belowText.flatMap { findVisible($0)?.frame }
        let aboveFrame = aboveText.flatMap { findVisible($0)?.frame }
        if belowText != nil, belowFrame == nil { return nil }
        if aboveText != nil, aboveFrame == nil { return nil }
        return candidates(text).first { element in
            guard isOnScreen(element) else { return false }
            let frame = element.frame
            if let below = belowFrame, frame.minY < below.maxY - 2 { return false }
            if let above = aboveFrame, frame.maxY > above.minY + 2 { return false }
            return true
        }
    }

    private func describe(_ step: [String: Any]) -> String {
        [("below", step["below"]), ("above", step["above"])]
            .compactMap { key, value in (value as? String).map { " \(key) \"\($0)\"" } }
            .joined()
    }

    /// The nearest text field under an anchor's text, else the nearest element of any kind.
    private func waitInputBelow(_ anchor: String, timeout: TimeInterval) -> XCUIElement? {
        let deadline = Date().addingTimeInterval(timeout)
        repeat {
            if let anchorFrame = findVisible(anchor)?.frame {
                let below = { (element: XCUIElement) -> Bool in
                    self.isOnScreen(element) && element.frame.minY >= anchorFrame.maxY - 2
                }
                let fields = [app.textFields, app.textViews, app.secureTextFields]
                    .flatMap { $0.allElementsBoundByIndex }
                    .filter(below)
                    .sorted { $0.frame.minY < $1.frame.minY }
                if let field = fields.first { return field }
            }
            Thread.sleep(forTimeInterval: 0.3)
        } while Date() < deadline
        return nil
    }

    private func waitVisible(_ text: String, timeout: TimeInterval, relativeTo step: [String: Any] = [:]) -> XCUIElement? {
        let deadline = Date().addingTimeInterval(timeout)
        repeat {
            if let element = findVisible(text, relativeTo: step) { return element }
            Thread.sleep(forTimeInterval: 0.3)
        } while Date() < deadline
        return nil
    }

    private func waitGone(_ text: String, timeout: TimeInterval, relativeTo step: [String: Any] = [:]) -> Bool {
        let deadline = Date().addingTimeInterval(timeout)
        repeat {
            if findVisible(text, relativeTo: step) == nil { return true }
            Thread.sleep(forTimeInterval: 0.3)
        } while Date() < deadline
        return false
    }

    // MARK: Coordinates and gestures

    private func origin() -> XCUICoordinate {
        app.coordinate(withNormalizedOffset: CGVector(dx: 0, dy: 0))
    }

    private func center(of element: XCUIElement) -> XCUICoordinate {
        element.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
    }

    /// "8%,8%" of the screen.
    private func coordinate(percent: String) -> XCUICoordinate {
        let parts = percent.split(separator: ",").map {
            (Double($0.trimmingCharacters(in: .whitespaces).replacingOccurrences(of: "%", with: "")) ?? 50) / 100
        }
        let size = app.frame.size
        return origin().withOffset(CGVector(dx: size.width * parts[0], dy: size.height * parts[1]))
    }

    private func drag(
        from start: XCUICoordinate, to end: XCUICoordinate, duration: TimeInterval, hold: TimeInterval = 0.1
    ) {
        let dx = end.screenPoint.x - start.screenPoint.x
        let dy = end.screenPoint.y - start.screenPoint.y
        let distance = (dx * dx + dy * dy).squareRoot()
        let velocity = XCUIGestureVelocity(rawValue: max(100, distance / max(0.1, duration)))
        start.press(forDuration: 0.05, thenDragTo: end, withVelocity: velocity, thenHoldForDuration: hold)
    }

    // MARK: Helpers

    private func seconds(_ value: Any?, default fallback: TimeInterval) -> TimeInterval {
        if let ms = value as? Double { return ms / 1000 }
        if let ms = value as? Int { return Double(ms) / 1000 }
        return fallback
    }

    private func attach(_ name: String) {
        let screenshot = XCUIScreen.main.screenshot()
        let attachment = XCTAttachment(screenshot: screenshot)
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
        // A simulator shares this Mac's disk, so the picture also lands where iphone.mjs says.
        if let directory = environment["FLOW_SHOTS"] {
            try? FileManager.default.createDirectory(atPath: directory, withIntermediateDirectories: true)
            try? screenshot.pngRepresentation.write(to: URL(fileURLWithPath: "\(directory)/\(name).png"))
        }
    }
}
