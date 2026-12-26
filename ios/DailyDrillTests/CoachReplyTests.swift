import XCTest
@testable import DailyDrill

final class CoachReplyTests: XCTestCase {
    private func shown(_ text: String) -> String { String(CoachReply.styled(text).characters) }

    private func bold(_ text: String) -> [String] {
        let styled = CoachReply.styled(text)
        return styled.runs.filter { $0.inlinePresentationIntent == .stronglyEmphasized }
            .map { String(styled[$0.range].characters) }
    }

    func testBoldIsDrawnAndItsMarksAreNotShown() {
        let reply = "**Gates:**\n- **Fixed rule?** Not quite.\n- **Harm?** Low."
        XCTAssertEqual(shown(reply), "Gates:\n- Fixed rule? Not quite.\n- Harm? Low.")
        XCTAssertEqual(bold(reply), ["Gates:", "Fixed rule?", "Harm?"])
    }

    func testCodeNamesAndStrayMarksStayAsWritten() {
        for text in ["", "Plain words.", "Pass *args and **kwargs or **options here.", "__init__ runs first.", "2 ** 3 ** 2", "**Unfinished"] {
            XCTAssertEqual(shown(text), text)
            XCTAssertEqual(bold(text), [])
        }
    }

    func testAReplyThatReachesTheLimitIsCutShort() {
        XCTAssertFalse(CoachReply(" Whole. ", outputTokens: CoachReply.maximumTokens - 1).isCutShort)
        XCTAssertEqual(CoachReply(" Whole. ", outputTokens: 1).text, "Whole.")
        XCTAssertTrue(CoachReply("Low, because", outputTokens: CoachReply.maximumTokens).isCutShort)
        XCTAssertTrue(CoachReply(String(repeating: "a", count: 5000), outputTokens: 1).isCutShort)
    }
}
