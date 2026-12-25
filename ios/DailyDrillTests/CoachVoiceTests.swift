import AVFoundation
import CoreGraphics
import XCTest
@testable import DailyDrill

// These need no model, account or network. The clip tests use the app's own clips when the coach build bundles
// them, and skip with a reason when they do not. Only the coach build bundles the clips.
final class CoachVoiceTests: XCTestCase {
    private func line(_ key: CoachVoiceKey, _ mouth: [ClosedRange<Double>] = [0.5...1.0]) -> CoachLine {
        CoachLine(key: key, text: "Line \(key.rawValue).", mouth: mouth)
    }

    // MARK: Which clip a reply gets

    func testEachKeyNamesItsClipAndItsFace() {
        XCTAssertEqual(CoachVoiceKey.allCases.map(\.rawValue), ["welcome", "quiz", "example", "clue", "correct", "explain"])
        XCTAssertEqual(CoachVoiceKey.welcome.expression, .listening)
        XCTAssertEqual(CoachVoiceKey.quiz.expression, .listening)
        XCTAssertEqual(CoachVoiceKey.clue.expression, .clue)
        XCTAssertEqual(CoachVoiceKey.correct.expression, .delight)
        XCTAssertEqual(CoachVoiceKey.example.expression, .explaining)
        XCTAssertEqual(CoachVoiceKey.explain.expression, .explaining)
    }

    func testAUsualReplyPicksItsClip() {
        XCTAssertEqual(CoachVoiceKey.forReply("Which job?", request: .quiz, expression: .listening), .quiz)
        XCTAssertEqual(CoachVoiceKey.forReply("Clue. Look.", request: .typed, expression: .clue), .clue)
        XCTAssertEqual(CoachVoiceKey.forReply("Correct. You did it.", request: .typed, expression: .delight), .correct)
        XCTAssertEqual(CoachVoiceKey.forReply("A use case starts.", request: .example, expression: .explaining), .example)
        XCTAssertEqual(CoachVoiceKey.forReply("A use case starts.", request: .typed, expression: .explaining), .explain)
    }

    func testAnAmbiguousOrPrivateReplyStaysSilent() {
        XCTAssertNil(CoachVoiceKey.forReply("```\ncode\n```", request: .typed, expression: .explaining))
        XCTAssertNil(CoachVoiceKey.forReply("   ", request: .typed, expression: .explaining))
        XCTAssertNil(CoachVoiceKey.forReply("Maybe.", request: .typed, expression: .listening))
        XCTAssertNil(CoachVoiceKey.forReply("Which?", request: .quiz, expression: .clue), "A quiz request keeps only the listening face")
    }

    func testTheClipAgreesWithTheFaceThatWasChosen() {
        let replies: [(reply: String, request: CoachRequest, message: String)] = [
            ("Which job takes up time?", .quiz, CoachPrompt.quiz),
            ("Clue. Look for a repeated task.", .typed, "Where do I start?"),
            ("A use case starts from a problem.", .typed, "What is it?"),
            ("A use case starts from a problem.", .example, CoachPrompt.example),
        ]
        for sample in replies {
            let face = CoachExpression.matching(reply: sample.reply, message: sample.message, request: sample.request, followsQuiz: false)
            if let key = CoachVoiceKey.forReply(sample.reply, request: sample.request, expression: face) {
                XCTAssertEqual(key.expression, face, sample.reply)
            }
        }
    }

    func testAUsualReplyIsNonEmptyShortAndHasNoCodeBlock() {
        XCTAssertTrue(CoachExpression.isUsual("Clue. Look."))
        XCTAssertFalse(CoachExpression.isUsual(" \n "))
        XCTAssertFalse(CoachExpression.isUsual("```x```"))
        XCTAssertFalse(CoachExpression.isUsual(String(repeating: "a", count: 2201)))
    }

    // MARK: Where the mouth is

    func testEachPaintedMouthSitsInsideItsSquare() {
        let square = CGRect(x: 0, y: 0, width: 1, height: 1)
        for face in CoachExpression.allCases {
            let spec = face.mouth
            if spec.style == .grin {
                XCTAssertTrue(square.contains(spec.cut), "\(face) grin cut")
            } else {
                XCTAssertTrue(square.contains(spec.center), "\(face) lip line")
                XCTAssertLessThan(spec.center.y + spec.size.height, 1, "\(face) opening stays in the square")
            }
        }
        XCTAssertEqual(CoachExpression.delight.mouth.style, .grin, "the laughing face moves its painted grin")
        XCTAssertEqual(Set(CoachExpression.allCases.filter { $0.mouth.style == .opening }), [.listening, .clue, .explaining])
        // Measured on the 208 point crops: the grin's cut is x 74, y 120, 61 by 32; the listening lip line is at (110, 139.6).
        let cut = CoachExpression.delight.mouth.cut
        XCTAssertEqual(cut.minX, 74 / 208, accuracy: 0.0005)
        XCTAssertEqual(cut.minY, 120 / 208, accuracy: 0.0005)
        XCTAssertEqual(cut.width, 61 / 208, accuracy: 0.0005)
        XCTAssertEqual(CoachExpression.listening.mouth.center.x, 110 / 208, accuracy: 0.0005)
        XCTAssertEqual(CoachExpression.listening.mouth.center.y, 139.6 / 208, accuracy: 0.0005)
        XCTAssertEqual(CoachExpression.listening.mouth.tilt, 7)
    }

    func testEveryMouthHasItsIntendedWidthAndHeight() {
        // CGFloat divisors on purpose: with Int literals, CGSize(width: 61 / 208) picks the Int overload and the grin
        // collapses to zero width. Each value is the pixel size on the 208 point crop, divided by 208.
        let side: CGFloat = 208
        let tolerance: CGFloat = 0.0005
        XCTAssertEqual(CoachExpression.listening.mouth.size.width, 25 / side, accuracy: tolerance, "listening width")
        XCTAssertEqual(CoachExpression.listening.mouth.size.height, 9.5 / side, accuracy: tolerance, "listening height")
        XCTAssertEqual(CoachExpression.clue.mouth.size.width, 29 / side, accuracy: tolerance, "clue width")
        XCTAssertEqual(CoachExpression.clue.mouth.size.height, 10 / side, accuracy: tolerance, "clue height")
        XCTAssertEqual(CoachExpression.delight.mouth.size.width, 61 / side, accuracy: tolerance, "delight width")
        XCTAssertEqual(CoachExpression.delight.mouth.size.height, 32 / side, accuracy: tolerance, "delight height")
        XCTAssertEqual(CoachExpression.explaining.mouth.size.width, 24 / side, accuracy: tolerance, "explaining width")
        XCTAssertEqual(CoachExpression.explaining.mouth.size.height, 9 / side, accuracy: tolerance, "explaining height")
        XCTAssertGreaterThan(CoachExpression.delight.mouth.size.width, 0, "the grin has a width")
        XCTAssertGreaterThan(CoachExpression.delight.mouth.size.height, 0, "the grin has a height")
    }

    // MARK: Timing

    func testTheMouthIsShutBetweenSyllablesAndAtTheEnds() {
        let mouth = [0.5...1.0, 2.0...2.5]
        XCTAssertEqual(CoachLipSync.openness(at: 0.2, mouth: mouth), 0)
        XCTAssertEqual(CoachLipSync.openness(at: 1.4, mouth: mouth), 0, "silence between syllables")
        XCTAssertEqual(CoachLipSync.openness(at: 0.5, mouth: mouth), 0, "the mouth starts shut")
        XCTAssertEqual(CoachLipSync.openness(at: 1.0, mouth: mouth), 0, "the mouth ends shut")
        XCTAssertEqual(CoachLipSync.openness(at: 2.5, mouth: mouth), 0, "the mouth ends shut")
        XCTAssertEqual(CoachLipSync.openness(at: .nan, mouth: mouth), 0)
    }

    /// Each span gives one smooth opening: it rises from shut to fully open once, then falls back once.
    /// There is no second peak inside a span, whatever its length.
    func testEachSpanIsOneOpeningWithOnePeak() {
        for length in [0.09, 0.2, 0.5, 1.4] {
            let span = 1.0...(1.0 + length)
            var previous = 0.0, rises = 0, falls = 0, peak = 0.0
            var rising = true
            for step in 0...1000 {
                let time = span.lowerBound + length * Double(step) / 1000
                let value = CoachLipSync.openness(at: time, mouth: [span])
                XCTAssertTrue((0...1).contains(value))
                peak = max(peak, value)
                if value > previous, !rising { rises += 1; rising = true }
                if value < previous, rising { falls += 1; rising = false }
                previous = value
            }
            XCTAssertEqual(peak, 1, accuracy: 0.001, "the span reaches fully open (length \(length))")
            XCTAssertEqual(CoachLipSync.openness(at: span.lowerBound, mouth: [span]), 0, accuracy: 0.001)
            XCTAssertEqual(CoachLipSync.openness(at: span.upperBound, mouth: [span]), 0, accuracy: 0.001)
            XCTAssertLessThanOrEqual(falls, 1, "one closing per span (length \(length))")
            XCTAssertLessThanOrEqual(rises, 1, "one opening per span (length \(length))")
        }
    }

    // MARK: Reading lines.json

    func testOnlyWellFormedLinesAreKept() {
        let json = """
        {
          "welcome": {"text": "Hi, let's begin.", "mouth": [[0.2, 0.9], [1.1, 1.8]]},
          "quiz": {"text": "", "mouth": [[0.1, 0.5]]},
          "clue": {"text": "Clue.", "mouth": [[1.0, 0.5]]},
          "correct": {"text": "Correct.", "mouth": [[0.0, 0.4, 0.6]]},
          "explain": {"text": "A short idea.", "mouth": [[0.3, 1.2]]},
          "example": {"text": "Oops", "mouth": "nope"},
          "other": {"text": "Not a key.", "mouth": []}
        }
        """
        let lines = CoachVoiceLibrary.parse(Data(json.utf8))
        XCTAssertEqual(Set(lines.keys), [.welcome, .explain])
        XCTAssertEqual(lines[.welcome]?.text, "Hi, let's begin.")
        XCTAssertEqual(lines[.welcome]?.mouth, [0.2...0.9, 1.1...1.8])
        XCTAssertEqual(lines[.explain]?.mouth, [0.3...1.2])
    }

    func testATimingThatIsABooleanOverlapsOrRunsBackwardsSpoilsItsEntry() {
        let entries = [
            #"{"welcome": {"text": "Hi.", "mouth": [[true, 0.9]]}}"#,
            #"{"welcome": {"text": "Hi.", "mouth": [[0.1, false]]}}"#,
            #"{"welcome": {"text": "Hi.", "mouth": [[0.5, 0.9], [0.8, 1.2]]}}"#,
            #"{"welcome": {"text": "Hi.", "mouth": [[0.9, 0.5]]}}"#,
            #"{"welcome": {"text": "Hi.", "mouth": [[0.6, 0.9], [0.1, 0.4]]}}"#,
        ]
        for json in entries {
            XCTAssertTrue(CoachVoiceLibrary.parse(Data(json.utf8)).isEmpty, json)
        }
        let touching = #"{"welcome": {"text": "Hi.", "mouth": [[0.1, 0.5], [0.5, 0.9]]}}"#
        XCTAssertEqual(CoachVoiceLibrary.parse(Data(touching.utf8))[.welcome]?.mouth, [0.1...0.5, 0.5...0.9],
                       "syllables that meet exactly are in order")
    }

    func testAQuizRequestSpeaksOnlyWhenTheReplyIsAQuestion() {
        XCTAssertNil(CoachVoiceKey.forReply("Here is a quiz for you.", request: .quiz, expression: .listening),
                     "a quiz request without a question stays silent")
        XCTAssertEqual(CoachVoiceKey.forReply("Which job takes up time?", request: .quiz, expression: .listening), .quiz)
    }

    func testAPendingQuestionWithdrawsTheOldLineSoItCannotReplay() {
        var state = CoachVoiceState(welcome: line(.welcome))
        _ = state.tapControl()
        state.withdraw()
        XCTAssertNil(state.current, "the old line is withdrawn while a question is pending")
        XCTAssertNil(state.speaking)
        XCTAssertEqual(state.control, .unavailable)
        XCTAssertNil(state.replace(with: nil), "an error leaves nothing to play")
        XCTAssertEqual(state.tapControl(), .none)
    }

    func testAReplyThatArrivesWhileInactiveShowsButDoesNotSpeak() {
        var state = CoachVoiceState(welcome: line(.welcome))
        _ = state.tapControl()
        XCTAssertNil(state.replace(with: line(.clue), speak: false), "inactive app: nothing starts")
        XCTAssertEqual(state.current?.key, .clue)
        XCTAssertEqual(state.control, .play, "the line is ready for Play")
    }

    func testAMissingOrBrokenFileGivesNoVoiceAndNoError() {
        XCTAssertTrue(CoachVoiceLibrary.parse(Data("not json".utf8)).isEmpty)
        XCTAssertTrue(CoachVoiceLibrary.parse(Data("[]".utf8)).isEmpty)
        // This test bundle has no CoachVoice folder, so the library is empty and the sheet shows no voice control.
        let library = CoachVoiceLibrary.load(from: Bundle(for: CoachVoiceTests.self))
        XCTAssertTrue(library.isEmpty)
        let player = CoachVoicePlayer(library: library)
        XCTAssertEqual(player.state.control, .unavailable)
        player.tapControl()
        player.showReply(nil)
        XCTAssertNil(player.state.speaking)
    }

    // MARK: The state the Play control follows

    func testTheVoiceStartsSilentAndOnlyPlayOptsIn() {
        var state = CoachVoiceState(welcome: line(.welcome))
        XCTAssertEqual(state.control, .play)
        XCTAssertNil(state.speaking)
        XCTAssertFalse(state.optedIn)
        XCTAssertEqual(state.tapControl(), .start(line(.welcome)))
        XCTAssertEqual(state.control, .stop)
        XCTAssertTrue(state.optedIn)
        state.finished()
        XCTAssertEqual(state.control, .replay)
        XCTAssertTrue(state.optedIn, "a clip that ends keeps the opt-in")
    }

    func testAReplyWaitsUntilTheLearnerOptsIn() {
        var state = CoachVoiceState(welcome: line(.welcome))
        XCTAssertNil(state.replace(with: line(.clue)), "not opted in: nothing starts")
        XCTAssertEqual(state.control, .play, "the new line is ready, not spoken")
        XCTAssertEqual(state.tapControl(), .start(line(.clue)))
        XCTAssertNotNil(state.replace(with: line(.explain)), "after opt-in the next reply speaks on its own")
        XCTAssertEqual(state.speaking?.key, .explain)
        XCTAssertEqual(state.control, .stop)
    }

    func testAnAmbiguousReplyNeverSpeaksAndLeavesNothingToPlay() {
        var state = CoachVoiceState(welcome: line(.welcome))
        _ = state.tapControl()
        state.finished()
        XCTAssertNil(state.replace(with: nil))
        XCTAssertEqual(state.control, .unavailable)
        XCTAssertEqual(state.tapControl(), .none)
        XCTAssertNil(state.speaking)
    }

    func testStopSilencesAndOptsOutSoNoLaterReplySpeaks() {
        var state = CoachVoiceState(welcome: line(.welcome))
        _ = state.tapControl()
        XCTAssertEqual(state.tapControl(), .stop)
        XCTAssertFalse(state.optedIn)
        XCTAssertEqual(state.control, .replay)
        XCTAssertNil(state.replace(with: line(.clue)))
    }

    func testAnInterruptionKeepsTheOptInAndTheLine() {
        var state = CoachVoiceState(welcome: line(.welcome))
        _ = state.tapControl()
        state.interrupt()
        XCTAssertNil(state.speaking)
        XCTAssertTrue(state.optedIn)
        XCTAssertEqual(state.control, .replay)
        XCTAssertEqual(state.current?.key, .welcome)
    }

    func testClearBringsTheWelcomeBackSilently() {
        var state = CoachVoiceState(welcome: line(.welcome))
        _ = state.tapControl()
        state.finished()
        _ = state.replace(with: line(.clue))
        state.reset(to: line(.welcome))
        XCTAssertNil(state.speaking)
        XCTAssertEqual(state.current?.key, .welcome)
        XCTAssertEqual(state.control, .play)
    }

    func testTurningTheVoiceOffKeepsTheLine() {
        var state = CoachVoiceState(welcome: line(.welcome))
        _ = state.tapControl()
        state.finished()
        state.optOut()
        XCTAssertFalse(state.optedIn)
        XCTAssertEqual(state.control, .replay)
        XCTAssertNil(state.replace(with: line(.clue)))
    }

    // MARK: The real clips, when this build has them

    func testEveryBundledClipIsWholeAndItsMouthFitsTheAudio() throws {
        let library = CoachVoiceLibrary.bundled
        try XCTSkipIf(library.isEmpty, "The coach voice clips are not in this build")
        for key in CoachVoiceKey.allCases {
            let line = try XCTUnwrap(library.line(key), "Missing the line for \(key.rawValue)")
            let url = try XCTUnwrap(library.url(for: key), "Missing the audio for \(key.rawValue)")
            let clip = try AVAudioPlayer(contentsOf: url)
            XCTAssertFalse(line.text.isEmpty, key.rawValue)
            XCTAssertFalse(line.mouth.isEmpty, key.rawValue)
            for span in line.mouth {
                XCTAssertLessThanOrEqual(span.upperBound, clip.duration + 0.05, "\(key.rawValue) mouth runs past its audio")
            }
        }
    }

    /// Runs the main run loop until the condition holds or the time is up, so main-queue callbacks can arrive.
    private func waitFor(timeout: TimeInterval = 5, _ condition: () -> Bool) -> Bool {
        let deadline = Date().addingTimeInterval(timeout)
        while !condition() && Date() < deadline {
            RunLoop.current.run(until: Date().addingTimeInterval(0.05))
        }
        return condition()
    }

    func testThePlayerSpeaksOnlyWhenAskedAndStopsOnInterruption() throws {
        let library = CoachVoiceLibrary.bundled
        try XCTSkipIf(library.isEmpty, "The coach voice clips are not in this build")
        let player = CoachVoicePlayer(library: library)
        XCTAssertNil(player.state.speaking, "the sheet opens silent")
        XCTAssertEqual(player.clock, 0)
        player.tapControl()
        try XCTSkipUnless(player.state.speaking != nil, "This simulator could not start audio")
        XCTAssertEqual(player.state.control, .stop)
        // The clip is prepared off the main thread first, so wait for the real clock to move before interrupting.
        XCTAssertTrue(waitFor { player.clock > 0 }, "the playback clock advances once the session is active")
        player.interrupt()
        XCTAssertNil(player.state.speaking)
        XCTAssertEqual(player.state.control, .replay)
        XCTAssertTrue(player.state.optedIn)
        XCTAssertEqual(player.clock, 0)
    }

    func testASupersededActivationCannotPlayLater() throws {
        let library = CoachVoiceLibrary.bundled
        try XCTSkipIf(library.isEmpty, "The coach voice clips are not in this build")
        let player = CoachVoicePlayer(library: library)
        player.tapControl()
        // Interrupt straight away, while the clip may still be preparing: this supersedes that start.
        player.interrupt()
        // Give any late preparation time to reach the main thread. None of them may start a clip.
        RunLoop.current.run(until: Date().addingTimeInterval(2))
        XCTAssertNil(player.state.speaking, "a superseded start never speaks")
        XCTAssertEqual(player.clock, 0, "no clip is playing after the start was superseded")
        XCTAssertEqual(player.state.control, .replay)
    }
}
