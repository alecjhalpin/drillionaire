// Plays the real app on a simulated iPhone: digs, watches a Google test ad, opens the shop, restarts.
// GitHub runs this on every push. Screenshots land in the folder named by PLAY_OUT.
import XCTest

final class PlayTest: XCTestCase {
    private let env = ProcessInfo.processInfo.environment
    private lazy var app = XCUIApplication(bundleIdentifier: env["GAME_ID"] ?? "com.example.drillionaire")
    private let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")

    private func note(_ s: String) { print("PLAYTEST \(s)") }
    private func shot(_ name: String) {
        let png = XCUIScreen.main.screenshot().pngRepresentation
        if let out = env["PLAY_OUT"] { try? png.write(to: URL(fileURLWithPath: out).appendingPathComponent(name + ".png")) }
    }
    private func button(_ text: String) -> XCUIElement {
        app.buttons.matching(NSPredicate(format: "label CONTAINS[c] %@", text)).firstMatch
    }
    /// Exact, because the Fuel upgrade is labelled "Dig for longer".
    private var digButton: XCUIElement { app.buttons.matching(NSPredicate(format: "label == 'Dig'")).firstMatch }
    private var collect: XCUIElement { app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Collect'")).firstMatch }
    private func point(_ x: Double, _ y: Double) -> XCUICoordinate { app.coordinate(withNormalizedOffset: CGVector(dx: x, dy: y)) }
    /// The Dig button never stops pulsing, so tap where it is instead of waiting for it to settle.
    private func press(_ b: XCUIElement) { b.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap() }

    /// Steers left and right until a sheet appears. Returns what ended the dig.
    private func dig(_ picture: String? = nil) -> String {
        press(digButton); var step = 0
        let end = Date().addingTimeInterval(90)
        while Date() < end {
            if button("Finish dig").exists { return "empty" }
            if collect.exists { return "results" }
            let xs = [0.25, 0.7, 0.45, 0.8]
            point(xs[step % 4], 0.7).press(forDuration: 0.05, thenDragTo: point(xs[(step + 1) % 4], 0.7)); step += 1
            if step == 2, let p = picture { shot(p) }
        }
        shot("stuck"); XCTFail("The dig never ended"); return "stuck"
    }

    /// Everything on screen whose label contains the text, with its position. Safe while the screen is changing.
    private func find(_ text: String) -> [(label: String, frame: CGRect)] {
        guard let root = try? app.snapshot() else { return [] }
        var out: [(label: String, frame: CGRect)] = [], queue: [XCUIElementSnapshot] = [root]
        while !queue.isEmpty {
            let e = queue.removeFirst(); queue += e.children
            if e.label.localizedCaseInsensitiveContains(text), e.frame.width > 0 { out.append((e.label, e.frame)) }
        }
        return out
    }
    private func tap(_ f: CGRect) { point(0, 0).withOffset(CGVector(dx: f.midX, dy: f.midY)).tap() }

    /// Watches until the reward is granted, then closes the ad the way a player would. True when the dig is back.
    private func closeAd() -> Bool {
        let earned = Date().addingTimeInterval(50)
        while Date() < earned, find("Reward granted").isEmpty { sleep(2) }
        note("reward granted: \(!find("Reward granted").isEmpty)"); shot("7-reward-granted")
        for n in 0..<12 {
            if button("Pause").exists { return true }
            let all = find("close")
            if n == 0 { for c in all { note("close button '\(c.label)' at \(c.frame)") } }
            if n < all.count { tap(all[all.count - 1 - n].frame); note("tapped close button \(all.count - 1 - n)") }
            else { point(0.934, 0.084).tap(); note("tapped the visible cross") }
            if n == 5 { print(app.debugDescription) }
            sleep(3)
        }
        return button("Pause").exists
    }

    override func setUp() { continueAfterFailure = false }
    override func tearDown() { shot("9-last-screen") }

    func testPlay() throws {
        app.launch()
        XCTAssertTrue(digButton.waitForExistence(timeout: 60), "The home screen never appeared")
        sleep(2); shot("1-home")

        XCTAssertEqual(dig("2-first-dig"), "results", "The first dig should go straight to the results")
        sleep(1); shot("3-first-result"); press(collect); note("first dig finished")

        // Google's own message comes first and leads to Apple's tracking question.
        let next = button("Continue")
        if next.waitForExistence(timeout: 30) { sleep(1); shot("4-google-message"); press(next); note("Google message shown") } else { note("Google message NOT shown") }
        let refuse = springboard.alerts.buttons["Ask App Not to Track"]
        if refuse.waitForExistence(timeout: 30) { shot("4-tracking-question"); refuse.tap(); note("tracking prompt shown and refused") } else { note("tracking prompt NOT shown") }
        for _ in 1...4 where button("Fuel, level 0").exists { press(button("Fuel, level 0")); _ = button("Fuel, level 1").waitForExistence(timeout: 15) } // a busy Mac can swallow a tap
        shot("5-bought-upgrade"); XCTAssertTrue(button("Fuel, level 1").exists, "The first dig should pay for an upgrade")
        sleep(10) // the first test ads load

        var watched = false
        for n in 1...5 where !watched {
            let end = dig()
            let video = button("Half a tank, free")
            if end == "empty", video.exists {
                shot("5-out-of-fuel"); press(video); sleep(6); shot("6-video-ad"); note("dig \(n): video opened")
                watched = closeAd()
                shot("7-after-video"); note("video finished, digging again: \(watched)")
                XCTAssertTrue(watched, "The dig did not resume after the video")
                let more = Date().addingTimeInterval(60); while Date() < more, !collect.exists { sleep(1) }
            } else if end == "empty" { note("dig \(n): no video on offer"); press(button("Finish dig")) }
            XCTAssertTrue(collect.waitForExistence(timeout: 15), "No results after the dig")
            press(collect); XCTAssertTrue(button("Museum").waitForExistence(timeout: 15), "Did not return home"); sleep(2)
        }
        note("rewarded video tested: \(watched)")
        sleep(4); shot("8-home-with-banner")

        let best = app.staticTexts.matching(NSPredicate(format: "label BEGINSWITH 'Best '")).firstMatch.label
        press(button("Shop")); sleep(2); shot("8-shop"); note("shop open: \(button("Restore purchases").exists)")
        XCTAssertTrue(button("Restore purchases").exists, "The shop did not open")

        app.terminate(); app.launch()
        XCTAssertTrue(digButton.waitForExistence(timeout: 60), "The game did not start a second time"); sleep(2)
        let again = app.staticTexts.matching(NSPredicate(format: "label BEGINSWITH 'Best '")).firstMatch.label
        note("saved record before '\(best)' after '\(again)'"); XCTAssertEqual(best, again, "Progress was lost on restart")
    }
}
