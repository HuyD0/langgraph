import XCTest

final class LessonJourney: XCTestCase {
    private let app = XCUIApplication()

    override func setUp() {
        super.setUp()
        continueAfterFailure = false
        app.launchEnvironment["DRILL_TEST_STORE"] = UUID().uuidString
        app.launch()
    }

    private func button(_ text: String) -> XCUIElement {
        app.webViews.buttons.matching(NSPredicate(format: "label CONTAINS[c] %@", text)).firstMatch
    }

    private func tap(_ text: String, scroll: Bool = false, file: StaticString = #filePath, line: UInt = #line) {
        let item = button(text)
        XCTAssertTrue(item.waitForExistence(timeout: 10), "Missing button \(text)", file: file, line: line)
        if scroll { scrollIntoView(item) }
        item.tap()
    }

    private func scrollIntoView(_ item: XCUIElement) {
        // WebKit can report an offscreen hit point while its automatic scroll is in flight.
        // Scroll first and locate the choice again between the two fixed bars.
        let web = app.webViews.firstMatch
        let visible = web.frame.insetBy(dx: 0, dy: 76)
        for _ in 0..<5 {
            let y = item.frame.midY
            if visible.minY...visible.maxY ~= y { break }
            let down = y > visible.maxY
            let from = web.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: down ? 0.72 : 0.28))
            let to = web.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: down ? 0.28 : 0.72))
            from.press(forDuration: 0.05, thenDragTo: to, withVelocity: .slow, thenHoldForDuration: 0.15)
        }
    }

    // Home opens on the welcome. Quick practice is one of its three cards.
    private func openQuickPractice() {
        tap("Quick practice", scroll: true)
        XCTAssertTrue(button("On the job").waitForExistence(timeout: 5))
    }

    private func capture(_ name: String) {
        let attachment = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
    }

    func testExperimentAndLeakage() {
        tap("Explore projects", scroll: true)
        tap("Run an AI experiment", scroll: true)
        tap("NIST · Govern 2.1", scroll: true)
        XCTAssertTrue(app.webViews.staticTexts["Who owns this decision?"].waitForExistence(timeout: 5))
        tap("Agree on a rule", scroll: true)
        tap("Next · Design", scroll: true)
        tap("Keep ticket 41", scroll: true)
        tap("Continue · Compare prompts", scroll: true)
        XCTAssertTrue(button("Small model with prompt 2").waitForExistence(timeout: 5))
        capture("A controlled comparison after removing a leaked case")
    }

    func testProjectAndReturn() {
        tap("Explore projects", scroll: true)
        tap("Check an AI answer")
        tap("The time", scroll: true)
        tap("Next · Design", scroll: true)
        XCTAssertTrue(button("This week’s notice").waitForExistence(timeout: 5))
        tap("All projects", scroll: true)
        tap("Check an AI answer")
        XCTAssertTrue(button("This week’s notice").waitForExistence(timeout: 5))
        capture("A project resumes at the next decision")
    }

    func testQuickPracticeAndPython() {
        openQuickPractice()
        tap("11 am")
        tap("Use 10 am", scroll: true)
        tap("View in Notebook", scroll: true)
        XCTAssertTrue(button("Practice again").waitForExistence(timeout: 5))
        tap("Practice again")
        let code = app.webViews.switches.matching(NSPredicate(format: "label CONTAINS 'Theory'")).firstMatch
        XCTAssertTrue(code.waitForExistence(timeout: 5))
        code.tap()
        tap("Run tests", scroll: true)
        let tests = app.webViews.staticTexts.matching(NSPredicate(format: "label CONTAINS '2 of 4 tests passed'")).firstMatch
        XCTAssertTrue(tests.waitForExistence(timeout: 8))
        capture("First Python tests")
    }

    func testIndependentDecisionAndFullLesson() {
        openQuickPractice()
        tap("On the job")
        XCTAssertTrue(button("Compare reasoning").waitForExistence(timeout: 5))
        XCTAssertFalse(button("Compare reasoning").isEnabled)
        tap("Browse tasks")
        tap("Tune a spam filter")
        let field = app.webViews.textViews.firstMatch
        XCTAssertTrue(field.waitForExistence(timeout: 5))
        field.tap()
        field.typeText("Try 0.7")
        tap("Compare reasoning", scroll: true)
        let example = app.webViews.staticTexts.matching(NSPredicate(format: "label CONTAINS '40 minutes'")).firstMatch
        XCTAssertTrue(example.waitForExistence(timeout: 5))
        tap("Full lesson", scroll: true)
        tap("Back to the path")
        tap("Resume task", scroll: true)
        XCTAssertTrue(field.waitForExistence(timeout: 5))
        XCTAssertEqual(field.value as? String, "Try 0.7")
    }

    func testLessonAndResume() {
        tap("Change daily path")
        XCTAssertTrue(button("Alternate lessons").waitForExistence(timeout: 15))
        capture("Welcome")
        tap("Alternate lessons")
        tap("Start lesson 1")
        tap("Next: Check")
        XCTAssertTrue(button("Give me a clue").waitForExistence(timeout: 5))
        XCTAssertFalse(button("Skip to Practice").exists)
        tap("Give me a clue")
        XCTAssertTrue(button("Tell me the answer").waitForExistence(timeout: 5))
        XCTAssertTrue(button("Skip to Practice").exists)
        capture("Clue")
        app.terminate()
        app.launch()
        XCTAssertTrue(button("Continue at Check").waitForExistence(timeout: 15))
        capture("Resume")
        tap("Continue at Check")
        tap("Research: valuable")
        tap("Next question")
        tap("Write the rule as code")
        tap("Next question")
        tap("Incubate: doable")
        tap("Next: Practice")
        let answers = ["Stopped at a gate", "Accelerate: worth", "Incubate: doable",
                       "Research: worth", "Shelve: small", "Stopped at a gate"]
        for (index, answer) in answers.enumerated() {
            tap(answer, scroll: true)
            tap(index == answers.count - 1 ? "See how you did" : "Next question", scroll: true)
        }
        tap("Next: Explain")
        tap("problem", scroll: true)
        tap("rule", scroll: true)
        tap("doable", scroll: true)
        tap("Finish lesson")
        XCTAssertTrue(button("Done for today").waitForExistence(timeout: 5))
        capture("Finished")
        tap("Keep going")
        XCTAssertTrue(button("Next: Check").waitForExistence(timeout: 5))
        let title = app.webViews.descendants(matching: .any).matching(identifier: "What happened to my YAML field?")
        XCTAssertTrue(title.firstMatch.waitForExistence(timeout: 5))
        capture("Next lesson")
    }

    func testChangeDailyPathAndResume() {
        tap("Change daily path")
        tap("Decide when AI helps")
        tap("Start lesson 1")
        tap("Next: Check")
        tap("Back to the path")
        tap("Change daily path")
        tap("Close without changing path")
        XCTAssertTrue(button("Continue at Check").waitForExistence(timeout: 5))
        tap("Change daily path")
        tap("Set up Databricks")
        XCTAssertTrue(button("Start today’s lesson").waitForExistence(timeout: 5))
        tap("Change daily path")
        tap("Decide when AI helps")
        tap("Continue at Check")
        XCTAssertTrue(button("Give me a clue").waitForExistence(timeout: 5))
    }

    func testMapSwipeAndReturn() {
        tap("Browse lesson map")
        let home = button("Back to Home")
        XCTAssertTrue(home.waitForExistence(timeout: 5))
        let art = app.webViews.switches["Interactive drawing"].firstMatch
        XCTAssertTrue(art.waitForExistence(timeout: 5))
        let origin = art.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
        // Swipe the painting, clear of the draggable miniature and the film button.
        let from = origin.withOffset(CGVector(dx: -10, dy: -55))
        let to = origin.withOffset(CGVector(dx: -128, dy: -55))
        from.press(forDuration: 0.05, thenDragTo: to, withVelocity: .slow, thenHoldForDuration: 0.1)
        let tokyo = app.webViews.staticTexts.matching(NSPredicate(format: "label CONTAINS[c] %@", "Tokyo")).firstMatch
        XCTAssertTrue(tokyo.waitForExistence(timeout: 5))
        capture("Tokyo map")
        home.tap()
        XCTAssertTrue(button("Browse lesson map").waitForExistence(timeout: 5))
        XCTAssertTrue(button("Start lesson 1").waitForExistence(timeout: 5))
    }

    private func openTour() {
        // WebKit exposes the dialog opener as Other on iOS 27. Look it up by its label.
        let tour = app.webViews.descendants(matching: .any).matching(
            NSPredicate(format: "label == %@", "Explore Sapporo in 3D")).firstMatch
        XCTAssertTrue(tour.waitForExistence(timeout: 6))
        tour.tap()
    }

    func testTourFromQuickPracticeOpensPlatformStages() {
        openQuickPractice()
        openTour()
        let gateway = app.webViews.switches["Akihabara, Platform"].firstMatch
        XCTAssertTrue(gateway.waitForExistence(timeout: 5))
        gateway.tap()
        tap("View lessons")
        tap("Make a change", scroll: true)
        tap("Terraform foundations", scroll: true)
        XCTAssertTrue(button("Lesson P3.1,").waitForExistence(timeout: 5))
        tap("Stages", scroll: true)
        tap("All topics", scroll: true)
        XCTAssertTrue(button("P12").waitForExistence(timeout: 5))
    }

    func testCityTourKeepsTheDailyPath() {
        tap("Browse lesson map")
        openTour()
        // WebKit exposes buttons with aria-pressed as switches.
        let nara = app.webViews.switches["Nara, Build and trace"].firstMatch
        XCTAssertTrue(nara.waitForExistence(timeout: 5))
        nara.tap()
        tap("Turn right")
        capture("Shrine gates")
        app.webViews.switches["Akihabara, Platform"].firstMatch.tap()
        capture("Server gateway")
        let ticket = app.webViews.links["Platform basics"].firstMatch
        XCTAssertTrue(ticket.waitForExistence(timeout: 5))
        ticket.tap()
        tap("Skip to practice")
        tap("Set auto_stop_mins to 10")
        tap("Next · Preview")
        tap("Back to map")
        XCTAssertTrue(ticket.waitForExistence(timeout: 10))
        ticket.tap()
        tap("Skip to practice")
        XCTAssertTrue(button("The run used the old value").waitForExistence(timeout: 10))
        tap("Back to map")
        tap("View lessons")
        XCTAssertTrue(app.webViews.switches["Platform"].firstMatch.waitForExistence(timeout: 5))
        tap("Back to Home")
        XCTAssertTrue(button("Change daily path. Current path: AI engineering").waitForExistence(timeout: 5))
        XCTAssertTrue(button("Start lesson 1").exists)
    }

    func testBundledDeckAndReturn() {
        tap("Change daily path")
        tap("Set up Databricks")
        let deck = app.webViews.links.matching(NSPredicate(format: "label CONTAINS[c] %@", "Platform deck")).firstMatch
        XCTAssertTrue(deck.waitForExistence(timeout: 10))
        scrollIntoView(deck)
        XCTAssertTrue(deck.isHittable)
        deck.tap()
        let start = app.webViews.buttons["3D walkthrough"].firstMatch
        XCTAssertTrue(start.waitForExistence(timeout: 20))
        tap("What comes next")
        let goals = app.webViews.staticTexts.matching(NSPredicate(format: "label CONTAINS[c] %@", "From a file to a warehouse")).firstMatch
        XCTAssertTrue(goals.waitForExistence(timeout: 5))
        tap("What comes next")
        XCTAssertTrue(goals.waitForNonExistence(timeout: 5))
        capture("Platform deck")
        tap("Start the story")
        tap("See what stays on")
        let timer = app.webViews.switches["10 min"].firstMatch
        XCTAssertTrue(timer.waitForExistence(timeout: 5))
        timer.tap()
        XCTAssertTrue(app.webViews.staticTexts["Stopped"].firstMatch.waitForExistence(timeout: 5))
        capture("Idle timer comparison")
        tap("See how settings are shared")
        tap("Preview the change")
        tap("Yes")
        XCTAssertTrue(button("Show the answer").waitForExistence(timeout: 5))
        tap("No")
        tap("See what happens next")
        tap("Try the practice ticket")
        tap("Set cluster_size to Small")
        XCTAssertTrue(button("Show the answer").waitForExistence(timeout: 5))
        tap("Set auto_stop_mins to 10")
        tap("Next · Preview")
        tap("The run used the old value")
        tap("Next · Review")
        capture("Plan review")
        tap("Pause and investigate")
        tap("Next · Verify")
        tap("The warehouse in Databricks")
        tap("See your review note")
        capture("Review note")
        tap("Continue to 3D walkthrough")
        XCTAssertTrue(button("Take the ticket").waitForExistence(timeout: 5))
        capture("Night shift")
        tap("Take the ticket")
        let shiftTimer = app.webViews.switches["10 min"].firstMatch
        XCTAssertTrue(shiftTimer.waitForExistence(timeout: 5))
        shiftTimer.tap()
        tap("Find the setting")
        tap("Propose 10 minutes")
        tap("Read the plan")
        XCTAssertTrue(button("Run as shown").waitForExistence(timeout: 5))
        capture("Signal room")
        tap("Run as shown")
        tap("Show the answer")
        tap("Pause for review")
        tap("Apply corrected plan")
        tap("Open SQL warehouses")
        tap("Finish the shift")
        XCTAssertTrue(button("Start full training").waitForExistence(timeout: 5))
        capture("Shift complete")
        tap("Start full training")
        XCTAssertTrue(button("Go on with a short tour").waitForExistence(timeout: 10))
        XCTAssertTrue(app.webViews.buttons["Go on"].firstMatch.waitForExistence(timeout: 5))
        capture("Dispatch room")
        app.webViews.buttons["Go on"].firstMatch.tap()
        let archive = app.webViews.buttons["GitHub"].firstMatch
        XCTAssertTrue(archive.waitForExistence(timeout: 10))
        XCTAssertTrue(app.webViews.buttons["Spacelift"].firstMatch.exists)
        XCTAssertTrue(app.webViews.buttons["Databricks"].firstMatch.exists)
        capture("File to Databricks")
        archive.tap()
        let detail = app.webViews.staticTexts.matching(NSPredicate(format: "label CONTAINS %@", "Add a warehouse entry")).firstMatch
        XCTAssertTrue(detail.waitForExistence(timeout: 5))
        archive.tap()
        XCTAssertTrue(detail.waitForNonExistence(timeout: 5))
        tap("Follow the change")
        tap("Next step")
        tap("Next step")
        XCTAssertTrue(button("Add data-science here").waitForExistence(timeout: 5))
        capture("Warehouse editor")
        tap("See an example")
        XCTAssertTrue(button("Hide example").waitForExistence(timeout: 5))
        XCTAssertFalse(button("Check the file").exists)
        tap("Hide example")
        tap("Add data-science here")
        XCTAssertTrue(button("Check the file").waitForExistence(timeout: 5))
        capture("Warehouse edit")
        tap("Check the file")
        let check = app.webViews.staticTexts.matching(NSPredicate(format: "label CONTAINS[c] %@", "How do you know the entry is right")).firstMatch
        XCTAssertTrue(check.waitForExistence(timeout: 8))
        let back = app.webViews.links["Back to Daily Drill"].firstMatch
        XCTAssertTrue(back.waitForExistence(timeout: 10))
        back.tap()
        XCTAssertTrue(button("Start lesson 1").waitForExistence(timeout: 10))
        XCTAssertTrue(deck.exists)
        capture("Back from deck")
    }

    #if LESSON_COACH && targetEnvironment(simulator)
    func testCoachRequiresExplicitSendAndFallsBack() {
        tap("Change daily path")
        tap("Alternate lessons")
        tap("Start lesson 1")
        tap("AI coach")
        let send = app.buttons["Send to Haiku"].firstMatch
        XCTAssertTrue(send.waitForExistence(timeout: 5))
        XCTAssertFalse(send.isEnabled)
        let field = app.textFields["coachQuestion"].firstMatch
        XCTAssertTrue(field.waitForExistence(timeout: 5))
        field.tap()
        field.typeText("password=example")
        XCTAssertTrue(app.staticTexts["Remove the possible key or password before sending."].waitForExistence(timeout: 4))
        XCTAssertFalse(send.isEnabled)
        app.buttons["Give an example"].firstMatch.tap()
        capture("Coach preview")
        XCTAssertTrue(send.isEnabled)
        XCTAssertFalse(app.staticTexts["coachNotice"].exists)
        send.tap()
        XCTAssertTrue(app.staticTexts["coachNotice"].waitForExistence(timeout: 6))
        capture("Offline coach")
        app.buttons["Close"].firstMatch.tap()
        tap("Next: Check")
        XCTAssertTrue(button("Give me a clue").waitForExistence(timeout: 5))
    }
    #endif

    func testSearchAndAppearance() {
        XCTAssertTrue(button("Start lesson 1").waitForExistence(timeout: 15))
        let notebook = app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label == %@", "Notebook")).firstMatch
        XCTAssertTrue(notebook.waitForExistence(timeout: 5))
        notebook.tap()
        let settings = app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label == %@", "Settings")).firstMatch
        XCTAssertTrue(settings.waitForExistence(timeout: 10))
        settings.tap()
        // WebKit exposes aria-pressed controls as switches on iOS.
        let light = app.webViews.switches["Light"]
        XCTAssertTrue(light.waitForExistence(timeout: 5))
        light.tap()
        XCTAssertEqual(light.value as? String, "1")
        tap("Close")
        XCTAssertTrue(button("Start lesson 1").waitForExistence(timeout: 5))
        capture("Light")
        tap("Start lesson 1")
        tap("Search lessons")
        tap("Close")
        XCTAssertTrue(button("Next: Check").waitForExistence(timeout: 5))
    }
}
