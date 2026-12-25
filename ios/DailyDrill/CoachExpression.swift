import CoreGraphics
import Foundation

/// Where one painted mouth sits in its square. Values are fractions of the square, from its top left corner.
struct CoachMouthSpec: Equatable {
    enum Style: Equatable {
        /// A closed mouth in the painting. While a clip plays, a dark opening drops from the lip line.
        case opening
        /// An open grin already painted. The painted grin itself moves from its top edge, the way a jaw does.
        case grin
    }

    let style: Style
    /// Opening: the middle of the closed lip line. Grin: the middle of the cut-out's top edge.
    let center: CGPoint
    /// Opening: the width and the largest opening. Grin: the size of the cut-out that moves.
    let size: CGSize
    /// Opening: the lip line's slant in degrees, positive when it rises to the right. Grin: unused, 0.
    var tilt: Double = 0

    /// The grin's cut-out, in fractions of the square, from its top left corner. Only a grin has one.
    var cut: CGRect {
        CGRect(x: center.x - size.width / 2, y: center.y, width: size.width, height: size.height)
    }
}

/// The four faces of the coach. The portrait holds them in a two by two grid of equal squares.
enum CoachExpression: CaseIterable {
    /// Upper left. Serious and attentive. This is the resting face and the safe fallback.
    case listening
    /// Upper right. A raised finger that points at a clue.
    case clue
    /// Lower left. Laughing. Only after a clear, fully correct answer to the coach's own quiz.
    case delight
    /// Lower right. Calm and confident while explaining.
    case explaining

    var column: Int {
        switch self {
        case .listening, .delight: return 0
        case .clue, .explaining: return 1
        }
    }

    var row: Int {
        switch self {
        case .listening, .clue: return 0
        case .delight, .explaining: return 1
        }
    }

    /// Where this face's mouth is. Measured on each 208 by 208 crop of the sheet: pixel values divided by 208.
    var mouth: CoachMouthSpec {
        // CGFloat, so every division below is a fraction. Integer sizes would pick the Int overload of CGSize and
        // truncate 61 / 208 to zero.
        let side: CGFloat = 208
        switch self {
        case .listening:
            // Lip line centre (110, 139.6), 25 wide, about 9.5 high at the widest opening, rising 7 degrees to the right.
            return CoachMouthSpec(style: .opening, center: CGPoint(x: 110 / side, y: 139.6 / side),
                                  size: CGSize(width: 25 / side, height: 9.5 / side), tilt: 7)
        case .clue:
            // Lip line centre (109, 138), 29 wide, about 10 high, falling 6 degrees to the right.
            return CoachMouthSpec(style: .opening, center: CGPoint(x: 109 / side, y: 138 / side),
                                  size: CGSize(width: 29 / side, height: 10 / side), tilt: -6)
        case .delight:
            // The painted grin: crop x 74, y 120, 61 by 32, with its top edge at y 122 and its middle at x 104.
            return CoachMouthSpec(style: .grin, center: CGPoint(x: (74 + 61 / 2.0) / side, y: 120 / side),
                                  size: CGSize(width: 61 / side, height: 32 / side))
        case .explaining:
            // Lip line centre (92, 137.5), 24 wide, about 9 high, falling 8 degrees to the right.
            return CoachMouthSpec(style: .opening, center: CGPoint(x: 92 / side, y: 137.5 / side),
                                  size: CGSize(width: 24 / side, height: 9 / side), tilt: -8)
        }
    }

    /// What VoiceOver reads for the face.
    var accessibilityValue: String {
        switch self {
        case .listening: return "Listening"
        case .clue: return "Pointing to a clue"
        case .delight: return "Delighted"
        case .explaining: return "Explaining calmly"
        }
    }

    /// Picks the face for one reply. The learner's words are never read for mood. The reply, the kind of
    /// request and whether the coach had just asked a quiz question decide the face. Every doubt picks a
    /// calmer face, so delight is the only face that needs every check to pass.
    static func matching(reply: String, message: String, request: CoachRequest, followsQuiz: Bool) -> CoachExpression {
        let text = reply.trimmingCharacters(in: .whitespacesAndNewlines)
        // An empty, unusual or very long reply gets the neutral face.
        guard isUsual(reply) else { return .listening }
        // While the coach waits for an answer to its own question, it stays serious.
        guard request != .quiz else { return .listening }
        if followsQuiz, request == .typed, isFullyCorrect(text), isPlainAnswer(message) {
            return .delight
        }
        let opening = text.lowercased().trimmingCharacters(in: CharacterSet(charactersIn: "*_#>\"' \t\n"))
        if startsWithAny(opening, clueOpenings) || containsAny(opening, corrections) || text.hasSuffix("?") {
            return .clue
        }
        return .explaining
    }

    /// A reply the sheet shows as usual: not empty, not very long and with no code block. Anything else gets
    /// the neutral face and no spoken line.
    static func isUsual(_ reply: String) -> Bool {
        let text = reply.trimmingCharacters(in: .whitespacesAndNewlines)
        return !text.isEmpty && text.count <= 2200 && !text.contains("```")
    }

    /// True only when the coach's last reply was its own quiz question, so the next typed message can be
    /// judged as an answer. A quiz request that produced no question does not count.
    static func quizWasAsked(request: CoachRequest, reply: String) -> Bool {
        request == .quiz && reply.trimmingCharacters(in: .whitespacesAndNewlines).hasSuffix("?")
    }

    /// The one verdict the tutor is told to give: "Correct. " with nothing that qualifies it. Any other
    /// opening, any question, and any word of contrast or missing part fails this check.
    static func isFullyCorrect(_ text: String) -> Bool {
        let verdict = "correct. "
        guard text.lowercased().hasPrefix(verdict), text.count > verdict.count, !text.contains("?") else { return false }
        return text.range(of: hedgeWords, options: [.regularExpression, .caseInsensitive]) == nil
    }

    /// A typed answer, not a help request, a question or a guess. Anything that asks for help blocks delight.
    static func isPlainAnswer(_ message: String) -> Bool {
        !message.contains("?") && message.range(of: requestWords, options: [.regularExpression, .caseInsensitive]) == nil
    }

    private static let clueOpenings = ["clue", "hint", "think", "look", "try", "ask yourself", "start by", "consider", "imagine"]
    private static let corrections = ["not quite", "not right", "not correct", "incorrect", "wrong", "almost", "close but", "missed"]
    /// Any of these after "Correct." means the reply qualifies or corrects the verdict. Contractions count too.
    private static let hedgeWords = #"\b(but|however|though|although|except|only|still|yet|partly|partial|almost|close|wrong\w*|incorrect|miss\w*|incomplete|lack\w*|unless|instead|need\w*)\b|not\b|n['’]t\b"#
    /// Any of these in the learner's message makes it a help request, a question or a guess.
    private static let requestWords = #"\b(help|clue|hint|example|explain|idk|guess|unsure|sure|know|what|why|how|show|give|answer|solution|skip|question|stuck|confused|lost)\b|can you|n['’]t\b|not\b"#

    private static func startsWithAny(_ text: String, _ words: [String]) -> Bool {
        words.contains { text.hasPrefix($0) }
    }

    private static func containsAny(_ text: String, _ words: [String]) -> Bool {
        words.contains { text.contains($0) }
    }
}

/// The two buttons that fill the draft. The sheet recognises them by this exact text.
enum CoachPrompt {
    static let example = "Can you give me an everyday example?"
    static let quiz = "Ask me one question about this lesson."
}

/// The kind of message the learner sent, judged only from the draft text the sheet itself filled in.
enum CoachRequest: Equatable {
    case typed
    case example
    case quiz

    init(message: String) {
        switch message {
        case CoachPrompt.quiz: self = .quiz
        case CoachPrompt.example: self = .example
        default: self = .typed
        }
    }
}
