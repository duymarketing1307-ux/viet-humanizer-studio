import XCTest

final class SafariTouchTests: XCTestCase {
    func testOpenEditorialFromHomepage() throws {
        continueAfterFailure = false
        let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
        safari.activate()
        let web = safari.webViews.firstMatch
        let target = web.descendants(matching: .any).matching(NSPredicate(format: "label == %@", "Biên tập chuyên sâu")).firstMatch
        let opened = web.descendants(matching: .any).matching(NSPredicate(format: "label == %@", "Ảnh SEO")).firstMatch
        XCTAssertTrue(target.waitForExistence(timeout: 45), String(safari.debugDescription.prefix(11000)))
        for _ in 0..<3 where !target.isHittable { web.swipeUp() }
        print("Editorial tab frame",target.frame,"hittable",target.isHittable)
        XCTAssertTrue(target.isHittable)
        target.tap()
        XCTAssertTrue(opened.waitForExistence(timeout: 30), String(safari.debugDescription.prefix(18000)))
        print("PASS Native XCTest tap opened Content Studio from the production homepage.")
    }
}
