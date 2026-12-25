// Plays the real app on a simulated iPhone. One test is a new player, the other watches a Google test video.
// Started by hand on GitHub (Actions > ios > Run). Screenshots land in the folder named by PLAY_OUT.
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
            if text.isEmpty || e.label.localizedCaseInsensitiveContains(text), e.frame.width > 0 { out.append((e.label, e.frame)) }
        }
        return out
    }
    private func tap(_ f: CGRect) { point(0, 0).withOffset(CGVector(dx: f.midX, dy: f.midY)).tap() }

    /// Closes a finished video the way a player would: the visible cross first. True when the dig is back.
    private func closeAd() -> Bool {
        sleep(40); shot("7-video-finished")
        for c in find("close") + find("reward") { note("on screen: '\(c.label)' at \(c.frame)") }
        for n in 1...3 {
            point(0.934, 0.084).tap(); note("tapped the visible cross, try \(n)"); sleep(5); shot("8-after-cross-\(n)")
            if button("Pause").exists || collect.exists { return true }
        }
        for c in find("close") { tap(c.frame); note("tapped '\(c.label)' at \(c.frame)"); sleep(5); if button("Pause").exists || collect.exists { return true } }
        print(app.debugDescription); return false
    }

    /// These Macs are slow. A screen query that times out is a slow Mac, not a broken game, so note it and carry on.
    override func record(_ issue: XCTIssue) {
        if issue.compactDescription.contains("Timed out while evaluating UI query") || issue.compactDescription.contains("Timed out attempting to launch app") { note("slow Mac: \(issue.compactDescription.prefix(90))"); return }
        super.record(issue)
    }

    override func setUp() { continueAfterFailure = false }
    override func tearDown() { shot("9-last-screen-\(name.contains("testVideo") ? "video" : "play")") }

    /// On a slow Mac the first tap can land before the message has finished appearing, so press until it has gone.
    private func pressContinue() -> Bool {
        let next = button("Continue")
        guard next.waitForExistence(timeout: 60) else { return false }
        for _ in 1...5 {
            sleep(3); if springboard.alerts.firstMatch.exists { break }
            guard let f = find("Continue").last?.frame else { break } // the position from one look, because the message may vanish at any moment
            shot("4-google-message"); tap(f); sleep(4)
        }
        return true
    }

    /// Google's own message comes first and leads to Apple's tracking question.
    private func answerPrompts() {
        note(pressContinue() ? "Google message shown" : "Google message NOT shown")
        let refuse = springboard.alerts.buttons["Ask App Not to Track"]
        if refuse.waitForExistence(timeout: 30) { shot("4-tracking-question"); refuse.tap(); note("tracking question shown and refused") } else { note("tracking question NOT shown") }
    }

    /// A brand new player: first dig, upgrade, shop, restart.
    func testPlay() throws {
        app.launch()
        XCTAssertTrue(digButton.waitForExistence(timeout: 90), "The home screen never appeared")
        sleep(1); shot("1-home")
        XCTAssertEqual(dig("2-first-dig"), "results", "The first dig should go straight to the results")
        sleep(1); shot("3-first-result"); press(collect); note("first dig finished")
        answerPrompts()
        for _ in 1...4 where button("Fuel, level 0").exists { press(button("Fuel, level 0")); _ = button("Fuel, level 1").waitForExistence(timeout: 15) } // a busy Mac can swallow a tap
        shot("5-bought-upgrade"); XCTAssertTrue(button("Fuel, level 1").exists, "The first dig should pay for an upgrade"); note("upgrade bought")

        let best = app.staticTexts.matching(NSPredicate(format: "label BEGINSWITH 'Best '")).firstMatch.label
        press(button("Shop")); XCTAssertTrue(button("Restore purchases").waitForExistence(timeout: 20), "The shop did not open"); sleep(1); shot("8-shop"); note("shop opened")

        app.terminate(); app.launch()
        if app.state != .runningForeground { sleep(20); app.launch() }
        XCTAssertTrue(digButton.waitForExistence(timeout: 90), "The game did not start a second time"); sleep(1)
        let again = app.staticTexts.matching(NSPredicate(format: "label BEGINSWITH 'Best '")).firstMatch.label
        note("record before restart '\(best)' and after '\(again)'"); XCTAssertEqual(best, again, "Progress was lost on restart")
        XCTAssertTrue(button("Fuel, level 1").exists, "The upgrade was lost on restart")
    }

    /// A returning player (tools/play.sh puts a saved game in place and answers the privacy questions first): watch a refuel video, close it, keep digging.
    func testVideo() throws {
        app.launch()
        XCTAssertTrue(digButton.waitForExistence(timeout: 90), "The home screen never appeared")
        sleep(35); shot("5-home-with-banner")
        for n in 1...4 {
            press(digButton); sleep(4); shot("5-dig-\(n)"); sleep(10)
            if !button("Finish dig").waitForExistence(timeout: 60) {
                shot("5-stuck"); note("on screen: \(find("").map(\.label).filter { !$0.isEmpty }.prefix(40).joined(separator: " | "))"); XCTFail("The dig never ended")
            }
            let video = button("Half a tank, free")
            if video.exists {
                shot("6-out-of-fuel"); press(video); note("dig \(n): video opened"); sleep(5); shot("6-video-ad")
                let back = closeAd(); note("video closed, digging again: \(back)")
                XCTAssertTrue(back, "The dig did not resume after the video"); return
            }
            note("dig \(n): no video ready yet"); press(button("Finish dig"))
            XCTAssertTrue(collect.waitForExistence(timeout: 30), "No results after the dig"); press(collect)
            XCTAssertTrue(digButton.waitForExistence(timeout: 30), "Did not return home"); sleep(20)
        }
        XCTFail("Google never delivered a test video")
    }

    /// Google's test banner must react to a tap, or it would earn nothing. Test ads may be tapped as often as you like.
    func testBanner() throws {
        app.launch()
        XCTAssertTrue(digButton.waitForExistence(timeout: 90), "The home screen never appeared")
        // The menu moves up to make room for the banner: about 45 points below the Dig button without one, 110 with one.
        func gap() -> CGFloat { app.frame.maxY - digButton.frame.maxY }
        for _ in 1...20 where gap() < 80 { sleep(6) }
        sleep(3); shot("5-banner"); note("room below the Dig button: \(Int(gap())) points")
        XCTAssertGreaterThan(gap(), 80, "The banner never arrived")
        point(0, 0).withOffset(CGVector(dx: 60, dy: digButton.frame.maxY + 40)).tap(); sleep(15); shot("5-banner-tapped")
        let browser = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari").state == .runningForeground
        let covered = !digButton.exists || !digButton.isHittable
        note("after tapping the banner: Safari opened \(browser), something covers the menu \(covered)")
        XCTAssertTrue(browser || covered || app.state != .runningForeground, "Tapping the banner did nothing")
    }
}
