import CryptoKit
import XCTest
@testable import DailyDrill

// The coach's sign-in to the gateway, against a stand-in that checks what the real one does: a challenge works
// once, the key is registered, and each signature covers the right text. No network, account or App Attest.
final class CoachGatewayTests: XCTestCase {
    private let gateway = FakeGateway()
    private let phone = FakeAttestor()
    private let keys = FakeKeyStore()

    private func session(now: @escaping @Sendable () -> Date = { Date() }) -> GatewaySession {
        GatewaySession(transport: gateway, attestor: phone, keyStore: keys, now: now)
    }

    private func refusal(_ session: GatewaySession) async -> GatewaySessionError? {
        do { _ = try await session.token(); return nil } catch { return error as? GatewaySessionError }
    }

    func testTheFirstQuestionRegistersAndALaterLaunchDoesNot() async throws {
        let first = try await session().token()
        XCTAssertEqual(first, "token-1")
        XCTAssertEqual(gateway.paths, ["/attest/challenge", "/attest/register", "/attest/challenge", "/session"])
        let second = try await session().token()
        XCTAssertEqual(second, "token-2")
        XCTAssertEqual(phone.made, 1)
    }

    func testATokenIsReusedUntilAMinuteBeforeItEnds() async throws {
        let clock = Clock()
        let session = session(now: { clock.date })
        let first = try await session.token()
        clock.date += 839
        let same = try await session.token()
        clock.date += 1
        let next = try await session.token()
        XCTAssertEqual([first, same, next], ["token-1", "token-1", "token-2"])
    }

    func testQuestionsAtTheSameTimeShareOneSignIn() async throws {
        let session = session()
        let tokens = try await withThrowingTaskGroup(of: String.self) { group in
            for _ in 0..<8 { group.addTask { try await session.token() } }
            return try await group.reduce(into: [String]()) { $0.append($1) }
        }
        XCTAssertEqual(Set(tokens), ["token-1"])
        XCTAssertEqual(phone.made, 1)
    }

    func testOnlyTheRefusedTokenIsForgotten() async throws {
        let session = session()
        _ = try await session.token()
        await session.invalidateToken("token-1")
        let second = try await session.token()
        await session.invalidateToken("token-1")
        let kept = try await session.token()
        XCTAssertEqual([second, kept], ["token-2", "token-2"])
    }

    func testAKeyNobodyKnowsAnyMoreIsReplacedOnce() async throws {
        keys.saved = "key-unknown-to-the-gateway"
        let token = try await session().token()
        XCTAssertEqual(token, "token-1")
        phone.dead = ["key-1"]
        _ = try await session().token()
        XCTAssertEqual(keys.saved, "key-2")
        phone.everyKeyDead = true
        let refused = await refusal(session())
        XCTAssertEqual(refused, .attestationFailed)
        XCTAssertEqual(phone.made, 3, "one new key, not a loop")
        XCTAssertNil(keys.saved)
    }

    func testAPhoneWithoutAppAttestSendsNothing() async {
        phone.isSupported = false
        let refused = await refusal(session())
        XCTAssertEqual(refused, .attestationUnsupported)
        XCTAssertEqual(gateway.paths, [])
    }

    func testRefusalsAndOutagesAreToldApartAndTheNextTryIsFree() async throws {
        let session = session()
        let cases: [(Int, String, GatewaySessionError)] = [
            (403, "gateway_revoked: off", .revoked), (500, "gateway_unavailable: records", .unavailable),
            (503, "", .unavailable), (429, "busy", .busy), (418, "", .rejected(status: 418)),
        ]
        for (status, message, expected) in cases {
            gateway.forced = (status, message)
            let refused = await refusal(session)
            XCTAssertEqual(refused, expected)
        }
        gateway.forced = nil
        let token = try await session.token()
        XCTAssertEqual(token, "token-1")
    }

    func testASlowSignInGivesUpInTime() async {
        gateway.delay = .seconds(5)
        let started = ContinuousClock.now
        do {
            _ = try await session().token(within: .milliseconds(100))
            XCTFail("expected no token")
        } catch { XCTAssertEqual(error as? GatewaySessionError, .unavailable) }
        XCTAssertLessThan(ContinuousClock.now - started, .seconds(3))
    }

    func testAFailedQuestionIsReadByTheGatewaysOwnWord() {
        let cases: [(String, CoachFailure)] = [
            ("gateway_cap_reached: today", .limitReached), ("rate_limit_error: gateway_cap_reached: today", .limitReached),
            ("permission_error: gateway_revoked", .turnedOff), ("authentication_error: over", .signInExpired),
            ("HTTP 401: no", .signInExpired), ("rate_limit_error: slow down", .unavailable),
            ("api_error: gateway_unavailable", .unavailable), ("the lesson says gateway_cap_reached", .unavailable), ("", .unavailable),
        ]
        for (text, expected) in cases { XCTAssertEqual(CoachFailure(errorText: text), expected, text) }
    }

    func testOnlyAPlainHostNameIsAnAddress() {
        XCTAssertEqual(CoachGateway.base(host: "gateway.example.com")?.absoluteString, "https://gateway.example.com")
        for bad in ["", "gateway", "https://gateway.example.com", "gateway.example.com/x", "gateway.example.com:8443",
                    "me@example.com", "gateway..example.com", "gateway.example.com\n", "Gateway.example.com"] {
            XCTAssertNil(CoachGateway.base(host: bad), bad)
        }
    }
}

private final class Clock: @unchecked Sendable { var date = Date(timeIntervalSince1970: 1_800_000_000) }

private final class FakeGateway: GatewayTransport, @unchecked Sendable {
    private let lock = NSLock()
    private var log: [String] = [], open: Set<String> = [], registered: Set<String> = [], tokens = 0
    var forced: (Int, String)?
    var delay: Duration = .milliseconds(20)
    var paths: [String] { lock.withLock { log } }

    func send(_ request: GatewayRequest) async throws -> (Data, Int) {
        try await Task.sleep(for: delay)
        return lock.withLock { answer(request) }
    }

    private func answer(_ request: GatewayRequest) -> (Data, Int) {
        log.append(request.path)
        if let forced { return error(forced.0, forced.1) }
        let sent = request.body.flatMap { try? JSONDecoder().decode([String: String].self, from: $0) } ?? [:]
        let key = sent["key_id"] ?? ""
        if request.path == "/attest/challenge" {
            let text = Data("challenge \(log.count)".utf8).base64EncodedString()
            open.insert(text)
            return (json(["challenge": text, "expires_in": 300]), 200)
        }
        guard let text = sent["challenge"], open.remove(text) != nil, let bytes = Data(base64Encoded: text) else {
            return error(400, "challenge")
        }
        // Written out here on purpose, apart from the app's own code: this is what the real gateway checks.
        if request.path == "/attest/register" {
            let hash = Data(SHA256.hash(data: bytes))
            guard sent["attestation"] == (Data(key.utf8) + hash).base64EncodedString() else { return error(400, "attestation") }
            registered.insert(key)
            return (Data(), 204)
        }
        guard registered.contains(key) else { return error(401, "gateway_unknown_key: register again") }
        let hash = Data(SHA256.hash(data: Data("botlane-gateway-session-v1".utf8) + bytes + Data(key.utf8)))
        guard sent["assertion"] == (Data(key.utf8) + hash).base64EncodedString() else { return error(401, "assertion") }
        tokens += 1
        return (json(["token": "token-\(tokens)", "expires_in": 900]), 200)
    }

    private func error(_ status: Int, _ message: String) -> (Data, Int) {
        (json(["type": "error", "error": ["type": "api_error", "message": message]]), status)
    }
    private func json(_ value: [String: Any]) -> Data { (try? JSONSerialization.data(withJSONObject: value)) ?? Data() }
}

private final class FakeAttestor: GatewayAttestor, @unchecked Sendable {
    var isSupported = true, everyKeyDead = false, dead: Set<String> = [], made = 0
    func generateKey() async throws -> String { made += 1; return "key-\(made)" }
    func attest(keyID: String, clientDataHash: Data) async throws -> Data { Data(keyID.utf8) + clientDataHash }
    func assert(keyID: String, clientDataHash: Data) async throws -> Data {
        if everyKeyDead || dead.contains(keyID) { throw GatewayAttestorError.invalidKey }
        return Data(keyID.utf8) + clientDataHash
    }
}

private final class FakeKeyStore: GatewayKeyStore, @unchecked Sendable {
    var saved: String?
    func keyID() -> String? { saved }
    func save(keyID: String) { saved = keyID }
    func clear() { saved = nil }
}
