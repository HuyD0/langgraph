import Foundation

/// One reply from the coach, ready to show.
struct CoachReply {
    /// Room for a 100-word answer and the thinking before it, which counts toward the same limit.
    static let maximumTokens = 1500
    private static let maximumCharacters = 4000

    let text: String
    /// The reply stopped at a limit, so its end is missing.
    let isCutShort: Bool

    init(_ content: String, outputTokens: Int) {
        let trimmed = content.trimmingCharacters(in: .whitespacesAndNewlines)
        text = String(trimmed.prefix(Self.maximumCharacters))
        isCutShort = outputTokens >= Self.maximumTokens || trimmed.count > Self.maximumCharacters
    }

    /// Draws **bold** as bold. Everything else stays as written, so names such as __init__ and **kwargs survive.
    static func styled(_ text: String) -> AttributedString {
        var styled = AttributedString()
        var rest = text[...]
        while let match = rest.firstMatch(of: /\*\*([^\s*](?:[^*\n]*[^\s*])?)\*\*/) {
            styled += AttributedString(rest[..<match.range.lowerBound])
            var bold = AttributedString(match.output.1)
            bold.inlinePresentationIntent = .stronglyEmphasized
            styled += bold
            rest = rest[match.range.upperBound...]
        }
        return styled + AttributedString(rest)
    }
}
