#if DEBUG && targetEnvironment(simulator)
import Foundation
import SwiftUI

/// Canned replies and a text size for the UI tests of the coach. Only this Debug build on the simulator
/// compiles this file, and only the test runner sets DRILL_COACH_FIXTURE or DRILL_COACH_TYPE_SIZE. Each key
/// gives one reply, in order. An empty list, or a key that runs out, falls through to the real coach. The
/// replies are about the lesson that opens on the simulator, "Is this a good AI use case?".
enum CoachFixture {
    private static var keys: [String] = (ProcessInfo.processInfo.environment["DRILL_COACH_FIXTURE"] ?? "")
        .split(separator: ",")
        .map(String.init)

    /// A text size the test forces on the sheet. The launch argument for text size does not reach the sheet on iOS 27.
    static let typeSize: DynamicTypeSize? = {
        switch ProcessInfo.processInfo.environment["DRILL_COACH_TYPE_SIZE"] {
        case "large": return .large
        case "accessibility5": return .accessibility5
        default: return nil
        }
    }()

    private static let replies: [String: String] = [
        "quiz": "Which job takes up time every week, in your own words?",
        "clue": "Clue. Look for a task your team repeats, and count the time it costs.",
        "correct": "Correct. You spotted a repeated task and named the time it costs. Now we’ve got something to measure.",
        "explain": "A good first use case starts from a business problem and a number to improve.",
        "unsafe": "```\nSample only\n```",
    ]

    static func next() -> String? {
        guard !keys.isEmpty else { return nil }
        return replies[keys.removeFirst()]
    }
}
#endif
