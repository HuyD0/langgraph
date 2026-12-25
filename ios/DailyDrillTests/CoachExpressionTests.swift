import XCTest
@testable import DailyDrill

// These run on any simulator with no model, account or network. They pin how a reply becomes a face.
// The matcher reads only the model's wording, so these tests use the same kind of replies the tutor is told to give.
final class CoachExpressionTests: XCTestCase {
    private let answer = "Our team spends hours sorting requests every week."
    private let quiz = "Which job takes up time every week, in your own words?"
    private let success = "Correct. You spotted a repeated task and named the time it costs. Now we’ve got something to measure."
    private let explanation = "A good first use case starts from a business problem and a number to improve."
    private let clue = "Clue. Look for a task your team repeats, and count the time it costs."

    private func face(
        _ reply: String,
        message: String = "Our team spends hours sorting requests every week.",
        request: CoachRequest = .typed,
        followsQuiz: Bool = false
    ) -> CoachExpression {
        CoachExpression.matching(reply: reply, message: message, request: request, followsQuiz: followsQuiz)
    }

    func testEachFaceHasItsOwnSquareOfTheSheet() {
        let cells = CoachExpression.allCases.map { "\($0.column),\($0.row)" }
        XCTAssertEqual(Set(cells).count, 4)
        XCTAssertEqual(Set(cells), ["0,0", "1,0", "0,1", "1,1"])
        XCTAssertEqual(CoachExpression.listening.accessibilityValue, "Listening")
        XCTAssertEqual(Set(CoachExpression.allCases.map(\.accessibilityValue)).count, 4)
    }

    func testEachFaceFollowsItsOwnKindOfReply() {
        XCTAssertEqual(face(quiz, message: CoachPrompt.quiz, request: .quiz), .listening)
        XCTAssertEqual(face(clue), .clue)
        XCTAssertEqual(face(success, followsQuiz: true), .delight)
        XCTAssertEqual(face(explanation), .explaining)
    }

    func testTheCoachStaysSeriousWhileItWaitsForAnAnswer() {
        XCTAssertEqual(face(quiz, message: CoachPrompt.quiz, request: .quiz), .listening)
    }

    func testDelightFollowsAClearCorrectAnswerToTheCoachQuiz() {
        XCTAssertEqual(face(success, message: answer, followsQuiz: true), .delight)
    }

    func testAFirstAnswerNeverLaughs() {
        XCTAssertEqual(face(success, message: answer, followsQuiz: false), .explaining)
    }

    func testAQuizThatDidNotAskAQuestionDoesNotCountAsOne() {
        XCTAssertTrue(CoachExpression.quizWasAsked(request: .quiz, reply: quiz))
        XCTAssertFalse(CoachExpression.quizWasAsked(request: .quiz, reply: "Ask yourself what repeats every week."))
        XCTAssertFalse(CoachExpression.quizWasAsked(request: .example, reply: "Is a model a program?"))
        XCTAssertFalse(CoachExpression.quizWasAsked(request: .typed, reply: "Is a model a program?"))
        let followsQuiz = CoachExpression.quizWasAsked(request: .quiz, reply: "Ask yourself what repeats every week.")
        XCTAssertNotEqual(face(success, message: answer, followsQuiz: followsQuiz), .delight)
    }

    // These five simulated replies triggered delight in the first version of the matcher.
    func testTheFalseLaughsFromReviewNeverShowDelight() {
        let replies = [
            "Correct the assumption that value alone is enough.",
            "Correctness depends on the data being ready. Try again.",
            "You got it backwards. Which part is missing?",
            "You got it! Let's take it step by step. What data can we use?",
            "That's right about value. You’re missing the data part.",
        ]
        for reply in replies {
            XCTAssertNotEqual(face(reply, message: answer, followsQuiz: true), .delight, reply)
        }
        XCTAssertEqual(face("You got it backwards. Which part is missing?", message: answer, followsQuiz: true), .clue)
    }

    func testMixedPraiseNeverShowsDelight() {
        let replies = [
            "Correct. But the data part is missing.",
            "Correct. You’re missing the data part.",
            "Correct. You named the task, but not the cost.",
            "Correct. Is the cost clear to you?",
            "Correct, but the second part is wrong.",
            "Correct, though it isn't complete.",
            "Correct. Only the task is right so far.",
        ]
        for reply in replies {
            XCTAssertNotEqual(face(reply, message: answer, followsQuiz: true), .delight, reply)
        }
    }

    func testAHedgedOrWrongAnswerNeverLaughs() {
        XCTAssertEqual(face("Not quite. Look at the examples again.", message: answer, followsQuiz: true), .clue)
        XCTAssertEqual(face("Almost. Count the time it costs.", message: answer, followsQuiz: true), .clue)
    }

    func testAHelpRequestOrQuestionNeverLaughs() {
        for message in ["Give me a clue", "I don't know", "help", "Is this right?", "Is a model a program?", CoachPrompt.example] {
            XCTAssertNotEqual(face(success, message: message, request: CoachRequest(message: message), followsQuiz: true), .delight, message)
        }
        XCTAssertNotEqual(face(success, message: "Give me a clue", followsQuiz: true), .delight)
    }

    func testAGuessWithoutAVerdictNeverLaughs() {
        XCTAssertNotEqual(face(explanation, message: "Yay, I got it!", followsQuiz: true), .delight)
        XCTAssertNotEqual(face("Maybe the time it costs.", message: answer, followsQuiz: true), .delight)
    }

    func testAClueUsesThePointingFace() {
        XCTAssertEqual(face(clue), .clue)
        XCTAssertEqual(face("Which task repeats every week?"), .clue)
    }

    func testAnExplanationUsesTheCalmFace() {
        XCTAssertEqual(face(explanation), .explaining)
        XCTAssertEqual(face(explanation, message: CoachPrompt.example, request: .example), .explaining)
    }

    func testStrangeRepliesFallBackToTheListeningFace() {
        XCTAssertEqual(face(""), .listening)
        XCTAssertEqual(face("   \n  "), .listening)
        XCTAssertEqual(face("```\nSample only\n```"), .listening)
        XCTAssertEqual(face(String(repeating: "a", count: 2201)), .listening)
        XCTAssertEqual(face(String(repeating: "a", count: 2200), followsQuiz: true), .explaining)
    }

    func testTheButtonTextDecidesTheRequestKind() {
        XCTAssertEqual(CoachRequest(message: CoachPrompt.quiz), .quiz)
        XCTAssertEqual(CoachRequest(message: CoachPrompt.example), .example)
        XCTAssertEqual(CoachRequest(message: "Quiz me please"), .typed)
    }
}
