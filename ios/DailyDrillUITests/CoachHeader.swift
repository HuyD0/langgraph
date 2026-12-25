#if LESSON_COACH && targetEnvironment(simulator)
import XCTest

// The header face and voice control in the native coach sheet. Each reply comes from the Debug simulator
// fixture, so these run with no model, account or network. The lesson is "Is this a good AI use case?".
final class CoachHeaderTests: XCTestCase {
    private let app = XCUIApplication()
    private let learner = "Our team spends hours sorting requests every week."

    private func launch(replies: [String], typeSize: String? = nil) {
        continueAfterFailure = false
        app.launchEnvironment["DRILL_TEST_STORE"] = UUID().uuidString
        app.launchEnvironment["DRILL_COACH_FIXTURE"] = replies.joined(separator: ",")
        if let typeSize { app.launchEnvironment["DRILL_COACH_TYPE_SIZE"] = typeSize }
        app.launch()
    }

    private func pageButton(_ text: String) -> XCUIElement {
        app.webViews.buttons.matching(NSPredicate(format: "label CONTAINS[c] %@", text)).firstMatch
    }

    private func tapPage(_ text: String, timeout: TimeInterval = 10, file: StaticString = #filePath, line: UInt = #line) {
        let item = pageButton(text)
        XCTAssertTrue(item.waitForExistence(timeout: timeout), "Missing button \(text)", file: file, line: line)
        item.tap()
    }

    // The same first-assignment path as LessonJourney: Choose path, the five-lesson track, the first assignment.
    private func openCoach() {
        tapPage("Choose path", timeout: 15)
        tapPage("Up to five AI lessons")
        tapPage("Start your first assignment")
        tapPage("AI coach")
        XCTAssertTrue(app.buttons["Send to Haiku"].waitForExistence(timeout: 5))
    }

    private var sheet: XCUIElement {
        app.scrollViews.containing(.textField, identifier: "coachQuestion").firstMatch
    }

    private var face: XCUIElement {
        app.descendants(matching: .any)["coachExpression"].firstMatch
    }

    private var voice: XCUIElement {
        app.buttons.matching(identifier: "coachVoice").firstMatch
    }

    private var voiceOff: XCUIElement {
        app.buttons.matching(identifier: "coachVoiceOff").firstMatch
    }

    private var caption: XCUIElement {
        app.staticTexts.matching(identifier: "coachCaption").firstMatch
    }

    private func expectFace(_ value: String, file: StaticString = #filePath, line: UInt = #line) {
        XCTAssertTrue(face.waitForExistence(timeout: 5), file: file, line: line)
        let matched = XCTNSPredicateExpectation(predicate: NSPredicate(format: "value == %@", value), object: face)
        XCTAssertEqual(XCTWaiter.wait(for: [matched], timeout: 8), .completed,
                       "Expected the face to read \(value)", file: file, line: line)
    }

    /// The voice control reads one of Play coach, Stop coach or Replay coach.
    // A transient state (a clip playing for under three seconds) is read at once when it is already there. The wait
    // only covers the moment a state changes, so a short clip cannot finish before the test looks.
    private func expectVoice(_ title: String, file: StaticString = #filePath, line: UInt = #line) {
        XCTAssertTrue(voice.waitForExistence(timeout: 5), "Missing the coach voice control", file: file, line: line)
        if voice.label == title { return }
        let matched = XCTNSPredicateExpectation(predicate: NSPredicate(format: "label == %@", title), object: voice)
        XCTAssertEqual(XCTWaiter.wait(for: [matched], timeout: 8), .completed,
                       "Expected the voice control to read \(title), found \(voice.label)", file: file, line: line)
    }

    /// The caption shows while the clip speaks. It is checked right after Play, before the clip can end.
    private func expectCaption(file: StaticString = #filePath, line: UInt = #line) {
        XCTAssertTrue(caption.exists || caption.waitForExistence(timeout: 5),
                      "Expected a caption while the clip speaks", file: file, line: line)
        XCTAssertFalse(caption.label.isEmpty, file: file, line: line)
    }

    private func expectNoCaption(file: StaticString = #filePath, line: UInt = #line) {
        XCTAssertTrue(caption.waitForNonExistence(timeout: 5), "The caption should be gone", file: file, line: line)
    }

    private func waitForReply(containing text: String, file: StaticString = #filePath, line: UInt = #line) {
        let reply = app.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", text)).firstMatch
        XCTAssertTrue(reply.waitForExistence(timeout: 8), "Missing reply \(text)", file: file, line: line)
    }

    /// The sheet scrolls, so an element above or below the visible part is brought up before it is used.
    private func scrollToReach(_ element: XCUIElement, file: StaticString = #filePath, line: UInt = #line) {
        var swipes = 0
        // At the largest text size the header sits in the scroll, so the starters and field are far down the list.
        while !element.isHittable && swipes < 20 {
            if element.exists && element.frame.midY < sheet.frame.midY {
                sheet.swipeDown()
            } else {
                sheet.swipeUp()
            }
            swipes += 1
        }
        XCTAssertTrue(element.isHittable, "Could not scroll to \(element)", file: file, line: line)
    }

    private func type(_ text: String) {
        let field = app.textFields["coachQuestion"].firstMatch
        XCTAssertTrue(field.waitForExistence(timeout: 5))
        scrollToReach(field)
        field.tap()
        field.typeText(text)
        expectFace("Listening")
        let send = app.buttons["Send to Haiku"].firstMatch
        let hittable = XCTNSPredicateExpectation(predicate: NSPredicate(format: "hittable == YES"), object: send)
        XCTAssertEqual(XCTWaiter.wait(for: [hittable], timeout: 8), .completed,
                       "Expected the Send button to be hittable before tapping")
    }

    /// With the keyboard up, the whole editor sits above the Send button. Being hittable is not enough: a few
    /// visible pixels still count as hittable. Polls with a predicate, so it does not sleep.
    private func expectEditorAboveSend(file: StaticString = #filePath, line: UInt = #line) {
        let field = app.textFields["coachQuestion"].firstMatch
        let send = app.buttons["Send to Haiku"].firstMatch
        XCTAssertTrue(app.keyboards.firstMatch.waitForExistence(timeout: 8), "Expected the keyboard to come up", file: file, line: line)
        let above = XCTNSPredicateExpectation(predicate: NSPredicate(block: { _, _ in
            field.exists && send.exists && field.frame.maxY <= send.frame.minY
        }), object: field)
        XCTAssertEqual(XCTWaiter.wait(for: [above], timeout: 8), .completed,
                       "Expected the whole editor above the Send button, editor \(field.frame), Send \(send.frame)",
                       file: file, line: line)
    }

    private func send() {
        let send = app.buttons["Send to Haiku"].firstMatch
        XCTAssertTrue(send.waitForExistence(timeout: 5))
        XCTAssertTrue(send.isEnabled)
        send.tap()
    }

    private func capture(_ name: String) {
        let attachment = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
    }

    func testTheFaceStartsListeningAndDraftsDoNotChangeIt() {
        launch(replies: ["quiz"])
        openCoach()
        expectFace("Listening")
        // Opening the sheet never speaks on its own.
        expectVoice("Play coach")
        expectNoCaption()
        type("Half a thought")
        expectEditorAboveSend()
        capture("Coach header listening")
    }

    func testAQuizLeavesTheCoachListening() {
        launch(replies: ["quiz"])
        openCoach()
        app.buttons["Quiz me"].firstMatch.tap()
        send()
        waitForReply(containing: "takes up time")
        expectFace("Listening")
        expectVoice("Play coach")
        capture("Coach quiz")
    }

    func testAClueUsesThePointingFace() {
        launch(replies: ["clue"])
        openCoach()
        type("Where do I start?")
        send()
        waitForReply(containing: "Clue.")
        expectFace("Pointing to a clue")
        XCTAssertTrue(voice.isEnabled, "A clue has a spoken line")
        capture("Coach clue")
    }

    func testAnExplanationUsesTheCalmFace() {
        launch(replies: ["explain"])
        openCoach()
        type("What is a use case?")
        send()
        waitForReply(containing: "starts from a business problem")
        expectFace("Explaining calmly")
        capture("Coach explanation")
    }

    func testDelightNeedsACorrectAnswerToTheQuiz() {
        launch(replies: ["quiz", "correct"])
        openCoach()
        app.buttons["Quiz me"].firstMatch.tap()
        send()
        waitForReply(containing: "takes up time")
        type(learner)
        send()
        waitForReply(containing: "something to measure")
        expectFace("Delighted")
        capture("Coach delight")
    }

    func testAFirstAnswerNeverLaughs() {
        launch(replies: ["correct"])
        openCoach()
        type(learner)
        send()
        waitForReply(containing: "something to measure")
        expectFace("Explaining calmly")
    }

    func testAnUnusualReplyFallsBackToListening() {
        launch(replies: ["unsafe"])
        openCoach()
        type("Show me the code")
        send()
        waitForReply(containing: "Sample only")
        expectFace("Listening")
        // An ambiguous reply has no spoken line, so the control is there but cannot play.
        XCTAssertFalse(voice.isEnabled, "A neutral reply must stay silent")
        expectNoCaption()
    }

    func testVoiceWaitsForPlayAndStopsOnTap() {
        launch(replies: ["clue"])
        openCoach()
        type("Where do I start?")
        send()
        waitForReply(containing: "Clue.")
        // A reply arrives silent until the learner presses Play.
        expectVoice("Play coach")
        expectNoCaption()
        voice.tap()
        expectCaption()
        expectVoice("Stop coach")
        capture("Coach voice speaking")
        voice.tap()
        expectVoice("Replay coach")
        expectNoCaption()
        XCTAssertFalse(voiceOff.exists, "Stop turns the voice off, so there is nothing to turn off")
        capture("Coach voice stopped")
    }

    func testClearBringsBackTheSilentWelcomeVoice() {
        launch(replies: ["clue"])
        openCoach()
        type("Where do I start?")
        send()
        waitForReply(containing: "Clue.")
        voice.tap()
        expectCaption()
        let clear = app.buttons["Clear conversation"].firstMatch
        scrollToReach(clear)
        clear.tap()
        expectVoice("Play coach")
        expectNoCaption()
    }

    func testVoiceOptInSpeaksLaterRepliesUntilStop() {
        launch(replies: ["quiz", "explain"])
        openCoach()
        app.buttons["Quiz me"].firstMatch.tap()
        send()
        waitForReply(containing: "takes up time")
        voice.tap()
        expectVoice("Stop coach")
        type("What is a use case?")
        send()
        waitForReply(containing: "starts from a business problem")
        // After opting in, the explanation speaks on its own.
        expectCaption()
        voice.tap()
        expectVoice("Replay coach")
        expectNoCaption()
        XCTAssertFalse(voiceOff.exists)
    }

    func testTurningTheVoiceOffKeepsReplayButSilencesLaterReplies() {
        launch(replies: ["quiz", "explain"])
        openCoach()
        app.buttons["Quiz me"].firstMatch.tap()
        send()
        waitForReply(containing: "takes up time")
        voice.tap()
        expectVoice("Stop coach")
        // Let the clip finish on its own. Stop would opt out, and this case needs the voice still on.
        expectVoice("Replay coach")
        expectNoCaption()
        XCTAssertTrue(voiceOff.exists, "Play opted in, so the way to silence later replies is shown")
        voiceOff.tap()
        XCTAssertFalse(voiceOff.exists)
        type("What is a use case?")
        send()
        waitForReply(containing: "starts from a business problem")
        expectNoCaption()
        expectVoice("Play coach")
        capture("Coach voice turned off")
    }

    func testClosingTheSheetSilencesTheVoiceAndTheNextOpenStartsSilent() {
        launch(replies: ["clue"])
        openCoach()
        type("Where do I start?")
        send()
        waitForReply(containing: "Clue.")
        voice.tap()
        expectVoice("Stop coach")
        app.buttons["Close"].firstMatch.tap()
        XCTAssertTrue(app.buttons["Send to Haiku"].firstMatch.waitForNonExistence(timeout: 5))
        tapPage("AI coach")
        XCTAssertTrue(app.buttons["Send to Haiku"].waitForExistence(timeout: 5))
        expectVoice("Play coach")
        expectNoCaption()
    }

    func testLeavingTheAppSilencesTheVoice() {
        launch(replies: ["clue"])
        openCoach()
        type("Where do I start?")
        send()
        waitForReply(containing: "Clue.")
        voice.tap()
        expectVoice("Stop coach")
        XCUIDevice.shared.press(.home)
        app.activate()
        expectVoice("Replay coach")
        expectNoCaption()
    }

    func testThePortraitAndVoiceStayInViewWhenTheSheetScrolls() {
        launch(replies: ["clue"])
        openCoach()
        type("Where do I start?")
        send()
        waitForReply(containing: "Clue.")
        sheet.swipeUp()
        XCTAssertTrue(face.isHittable, "The portrait stays pinned above the scrolling part")
        XCTAssertTrue(voice.isHittable, "The voice control stays pinned above the scrolling part")
    }

    func testTheHeaderFitsTheLargestTextSize() {
        launch(replies: [], typeSize: "accessibility5")
        openCoach()
        expectFace("Listening")
        let label = app.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", "Claude Haiku 5.5")).firstMatch
        XCTAssertTrue(label.waitForExistence(timeout: 5))
        // The portrait grows from its normal 76 points and stops at 112. The title then sits under it, not beside it.
        XCTAssertGreaterThanOrEqual(face.frame.width, 100, "The portrait should grow at the largest text size")
        XCTAssertLessThanOrEqual(face.frame.width, 112.5)
        XCTAssertGreaterThanOrEqual(label.frame.minY, face.frame.maxY - 1, "The header should stack")
        // The voice control keeps the 44 point target at the largest text size.
        XCTAssertGreaterThanOrEqual(voice.frame.height, 44, "The voice control should keep a 44 point target")
        let example = app.buttons["Give an example"].firstMatch
        let quiz = app.buttons["Quiz me"].firstMatch
        scrollToReach(example)
        XCTAssertGreaterThanOrEqual(quiz.frame.minY, example.frame.maxY - 1, "The starter buttons should stack")
        scrollToReach(app.textFields["coachQuestion"].firstMatch)
        XCTAssertTrue(app.buttons["Send to Haiku"].firstMatch.isHittable)
        capture("Coach header at the largest text size")
    }
}
#endif
