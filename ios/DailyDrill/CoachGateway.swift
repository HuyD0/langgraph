import CryptoKit
import DeviceCheck
import Foundation
import Security

// The coach's way to Claude through the owner's own gateway. The gateway holds the Claude sign-in, keeps the
// spending limits and writes the traces. The app holds only the gateway's address, which is not a secret.
//
// App Attest proves this is the real app on a real iPhone. The app registers one key, then trades a signature
// for a token that lasts 15 minutes. The token stays in memory and the keychain holds only the key's id.
// No question or answer passes through this file, and nothing here is logged.

/// What the app and the gateway agree on: addresses, headers, and the words that start its error messages.
/// The gateway's own docs/GATEWAY.md describes the other side.
enum CoachGateway {
    static let wakePath = "/healthz"
    static let challengePath = "/attest/challenge"
    static let registerPath = "/attest/register"
    static let sessionPath = "/session"
    /// The Claude package adds "v1/messages" to it.
    static let messagesPath = "/ai-gateway/anthropic"

    /// The gateway's name for the coach's model. The gateway decides which Claude model that is.
    static let model = "daily-drill-coach"

    static let capReachedMarker = "gateway_cap_reached"
    static let revokedMarker = "gateway_revoked"
    static let unknownKeyMarker = "gateway_unknown_key"
    static let unavailableMarker = "gateway_unavailable"
    static let unavailableStatuses: Set<Int> = [502, 503, 504]

    /// The address for a plain host name such as "gateway.example.com", or nil. A scheme, port, path or
    /// user name is refused: the token only ever goes over https to the one host the build names.
    static func base(host: String) -> URL? {
        guard host.count <= 253,
              host.wholeMatch(of: /(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}/) != nil else { return nil }
        return URL(string: "https://\(host)")
    }

    /// The feature is one of the gateway's fixed words. The app and model names are what single out the coach.
    /// Nothing here changes from one question to the next: the Claude package keeps one connection for each
    /// distinct set of headers and never lets it go.
    static func modelHeaders(token: String) -> [String: String] {
        ["Authorization": "Bearer \(token)", "X-Gateway-Feature": "ask"]
    }

    // MARK: Signing in

    /// The text every session signature starts with. All apps on the gateway use the same one, so it keeps
    /// the name of the first app.
    private static let sessionPurpose = "botlane-gateway-session-v1"

    static func attestationHash(challenge: Data) -> Data { Data(SHA256.hash(data: challenge)) }

    static func assertionHash(challenge: Data, keyID: String) -> Data {
        Data(SHA256.hash(data: Data(sessionPurpose.utf8) + challenge + Data(keyID.utf8)))
    }

    struct Challenge {
        /// As the gateway sent it (base64), to be sent back unchanged.
        let text: String
        /// Its bytes, which are what gets hashed.
        let bytes: Data
    }

    struct SessionToken: Sendable {
        let token: String
        let expiresIn: TimeInterval
    }

    static func wakeRequest() -> GatewayRequest { GatewayRequest(method: "GET", path: wakePath, body: nil) }

    static func challengeRequest(keyID: String) -> GatewayRequest {
        post(challengePath, ["key_id": keyID])
    }

    static func registerRequest(keyID: String, attestation: Data, challenge: Challenge) -> GatewayRequest {
        post(registerPath, ["key_id": keyID, "attestation": attestation.base64EncodedString(), "challenge": challenge.text])
    }

    static func sessionRequest(keyID: String, assertion: Data, challenge: Challenge) -> GatewayRequest {
        post(sessionPath, ["key_id": keyID, "assertion": assertion.base64EncodedString(), "challenge": challenge.text])
    }

    static func challenge(from body: Data) -> Challenge? {
        struct Reply: Decodable { let challenge: String }
        guard let reply = try? JSONDecoder().decode(Reply.self, from: body),
              let bytes = Data(base64Encoded: reply.challenge), !bytes.isEmpty else { return nil }
        return Challenge(text: reply.challenge, bytes: bytes)
    }

    static func sessionToken(from body: Data) -> SessionToken? {
        struct Reply: Decodable { let token: String; let expires_in: Double }
        guard let reply = try? JSONDecoder().decode(Reply.self, from: body),
              !reply.token.isEmpty, reply.expires_in > 0 else { return nil }
        return SessionToken(token: reply.token, expiresIn: reply.expires_in)
    }

    /// The message in an error body, or nil when the body isn't one.
    static func errorMessage(in body: Data) -> String? {
        struct Reply: Decodable { struct Detail: Decodable { let message: String }; let error: Detail }
        return (try? JSONDecoder().decode(Reply.self, from: body))?.error.message
    }

    private static func post(_ path: String, _ fields: [String: String]) -> GatewayRequest {
        GatewayRequest(method: "POST", path: path, body: try? JSONEncoder().encode(fields))
    }
}

/// One call to the gateway's own addresses. Questions to Claude go through the Claude package instead.
struct GatewayRequest: Sendable {
    let method: String
    let path: String
    let body: Data?
}

/// Why the coach gave no answer, in the few cases the sheet words differently.
enum CoachFailure: Error, Equatable {
    /// A spending limit is used up. Asking again today won't help.
    case limitReached
    /// The gateway has switched this install off.
    case turnedOff
    /// The token ran out or is unknown: get a new one and ask once more.
    case signInExpired
    case unsupported
    case unverified
    case unavailable

    /// Reads the text of a failed question's error. The Claude package hides the status and the body, so
    /// the word the gateway starts its message with is what tells the cases apart. The text may have the
    /// error's type in front ("permission_error: gateway_revoked…"). It is read here and not kept.
    init(errorText: String) {
        var text = errorText.trimmingCharacters(in: .whitespacesAndNewlines)
        var kind = ""
        if let match = text.prefixMatch(of: /([a-z_]+_error):\s*/) {
            kind = String(match.1)
            text = String(text[match.range.upperBound...])
        }
        if text.hasPrefix(CoachGateway.capReachedMarker) { self = .limitReached }
        else if text.hasPrefix(CoachGateway.revokedMarker) { self = .turnedOff }
        else if text.hasPrefix(CoachGateway.unknownKeyMarker) || kind == "authentication_error"
                    || text.hasPrefix("HTTP 401") { self = .signInExpired }
        else { self = .unavailable }
    }

    init(_ error: GatewaySessionError) {
        switch error {
        case .attestationUnsupported: self = .unsupported
        case .attestationFailed: self = .unverified
        case .revoked: self = .turnedOff
        case .busy, .unavailable, .rejected: self = .unavailable
        }
    }
}

/// Sends one call to the gateway's own endpoints and gives back the body and the HTTP status. The app's
/// version uses a URL session; it throws only when no answer came at all.
protocol GatewayTransport: Sendable {
    func send(_ request: GatewayRequest) async throws -> (Data, Int)
}

/// App Attest, as the session needs it. The app's version wraps `DCAppAttestService`.
protocol GatewayAttestor: Sendable {
    /// False on the simulator and on hardware without a Secure Enclave.
    var isSupported: Bool { get }
    /// Makes a new key and returns its id.
    func generateKey() async throws -> String
    /// Apple's attestation of the key over `clientDataHash`. Throws `GatewayAttestorError.invalidKey` when
    /// Apple no longer knows the key.
    func attest(keyID: String, clientDataHash: Data) async throws -> Data
    /// A signature over `clientDataHash` with the key. Throws `GatewayAttestorError.invalidKey` when Apple
    /// no longer knows the key (after a delete and reinstall, say).
    func assert(keyID: String, clientDataHash: Data) async throws -> Data
}

enum GatewayAttestorError: Error, Sendable, Hashable {
    /// The saved key is dead: forget it and register a new one.
    case invalidKey
}

/// Where the id of the registered key is kept between launches (the app's keychain, under its own service
/// name). Only the id is kept; tokens never are.
protocol GatewayKeyStore: Sendable {
    func keyID() -> String?
    func save(keyID: String)
    func clear()
}

/// Why the session could give no token.
enum GatewaySessionError: Error, Sendable, Hashable {
    /// App Attest can't run on this device.
    case attestationUnsupported
    /// App Attest ran and gave an error, or the gateway refused the key twice.
    case attestationFailed
    /// This install was turned off at the gateway.
    case revoked
    /// The gateway is rate-limiting.
    case busy
    /// No answer, a 502 to 504, or an answer that couldn't be read.
    case unavailable
    /// Any other refusal, by its status.
    case rejected(status: Int)
}

/// This install's sign-in to the gateway: an App Attest key registered once, and a short-lived session
/// token fetched with it and reused until it is about to run out. The token lives in memory only.
///
/// Nothing that is typed or answered passes through here: the session only ever sends key ids, challenges,
/// attestations and assertions.
actor GatewaySession {
    /// A token this close to running out is replaced before it is used.
    static let refreshMargin: TimeInterval = 60

    private let transport: any GatewayTransport
    private let attestor: any GatewayAttestor
    private let keyStore: any GatewayKeyStore
    private let now: @Sendable () -> Date

    private var current: (token: String, expires: Date)?
    private var refresh: Task<CoachGateway.SessionToken, any Error>?

    init(transport: any GatewayTransport, attestor: any GatewayAttestor, keyStore: any GatewayKeyStore,
         now: @escaping @Sendable () -> Date = { Date() }) {
        self.transport = transport
        self.attestor = attestor
        self.keyStore = keyStore
        self.now = now
    }

    /// A session token to put on a model call. Registers this install on first use, reuses a token until
    /// 60 seconds before it runs out, and shares one fetch between callers that ask at the same time.
    func token() async throws -> String {
        if let current, now() < current.expires.addingTimeInterval(-Self.refreshMargin) {
            return current.token
        }
        if let refresh { return try await refresh.value.token }
        let task = Task { try await self.fetchToken() }
        refresh = task
        defer { refresh = nil }
        let fetched = try await task.value
        current = (fetched.token, now().addingTimeInterval(fetched.expiresIn))
        return fetched.token
    }

    /// Forgets the token, after a model call was refused for it. Give the refused token so a newer one,
    /// fetched meanwhile by another caller, is kept.
    func invalidateToken(_ refused: String? = nil) {
        if let refused, current?.token != refused { return }
        current = nil
    }

    /// Wakes the gateway's container ahead of a request. Best effort: the answer and any error are ignored.
    func wake() async {
        _ = try? await transport.send(CoachGateway.wakeRequest())
    }

    // MARK: Fetching

    /// Runs inside the shared task. A key the gateway or Apple no longer knows is replaced once; a second
    /// refusal is an error, never another round.
    private func fetchToken() async throws -> CoachGateway.SessionToken {
        guard attestor.isSupported else { throw GatewaySessionError.attestationUnsupported }
        do {
            return try await openSession()
        } catch Step.deadKey {
            keyStore.clear()
        }
        do {
            return try await openSession()
        } catch Step.deadKey {
            keyStore.clear()
            throw GatewaySessionError.attestationFailed
        }
    }

    private enum Step: Error { case deadKey }

    private func openSession() async throws -> CoachGateway.SessionToken {
        let keyID: String
        if let saved = keyStore.keyID() { keyID = saved } else { keyID = try await register() }
        let challenge = try await challenge(keyID: keyID)
        let assertion = try await attested {
            try await attestor.assert(
                keyID: keyID, clientDataHash: CoachGateway.assertionHash(challenge: challenge.bytes, keyID: keyID))
        }
        let body = try await send(CoachGateway.sessionRequest(keyID: keyID, assertion: assertion, challenge: challenge))
        guard let token = CoachGateway.sessionToken(from: body) else { throw GatewaySessionError.unavailable }
        return token
    }

    /// Makes a key, has Apple attest it over the gateway's challenge, and saves its id once the gateway has
    /// accepted it.
    private func register() async throws -> String {
        let keyID = try await attested { try await attestor.generateKey() }
        let challenge = try await challenge(keyID: keyID)
        let attestation = try await attested {
            try await attestor.attest(
                keyID: keyID, clientDataHash: CoachGateway.attestationHash(challenge: challenge.bytes))
        }
        _ = try await send(CoachGateway.registerRequest(keyID: keyID, attestation: attestation, challenge: challenge))
        try Task.checkCancellation()
        keyStore.save(keyID: keyID)
        return keyID
    }

    private func challenge(keyID: String) async throws -> CoachGateway.Challenge {
        let body = try await send(CoachGateway.challengeRequest(keyID: keyID))
        guard let challenge = CoachGateway.challenge(from: body) else { throw GatewaySessionError.unavailable }
        return challenge
    }

    /// Runs an App Attest step, turning its errors into the session's own.
    private func attested<Value: Sendable>(_ step: () async throws -> Value) async throws -> Value {
        do {
            return try await step()
        } catch is CancellationError {
            throw CancellationError()
        } catch GatewayAttestorError.invalidKey {
            throw Step.deadKey
        } catch {
            throw GatewaySessionError.attestationFailed
        }
    }

    /// Sends one call and reads its status. Returns the body of a 2xx.
    private func send(_ request: GatewayRequest) async throws -> Data {
        let body: Data
        let status: Int
        do {
            (body, status) = try await transport.send(request)
        } catch is CancellationError {
            throw CancellationError()
        } catch {
            try Task.checkCancellation()
            throw GatewaySessionError.unavailable
        }
        if (200..<300).contains(status) { return body }
        let message = CoachGateway.errorMessage(in: body) ?? ""
        if message.hasPrefix(CoachGateway.unknownKeyMarker) { throw Step.deadKey }
        if message.hasPrefix(CoachGateway.revokedMarker) { throw GatewaySessionError.revoked }
        if message.hasPrefix(CoachGateway.unavailableMarker) { throw GatewaySessionError.unavailable }
        if CoachGateway.unavailableStatuses.contains(status) { throw GatewaySessionError.unavailable }
        if status == 429 || status == 529 { throw GatewaySessionError.busy }
        throw GatewaySessionError.rejected(status: status)
    }
}

// MARK: - On the phone

extension GatewaySession {
    /// The real one: calls over the network, App Attest, and the keychain.
    static func live(base: URL) -> GatewaySession {
        GatewaySession(transport: GatewayNetwork(base: base), attestor: DeviceAttestor(), keyStore: KeychainKeyStore())
    }

    /// A token, or `unavailable` after `limit`. The first sign-in waits for Apple and for the gateway to start.
    /// The fetch itself is left to finish, so the next question may find its token ready.
    func token(within limit: Duration) async throws -> String {
        let (answers, answer) = AsyncStream.makeStream(of: Result<String, any Error>.self)
        Task {
            do { answer.yield(.success(try await self.token())) } catch { answer.yield(.failure(error)) }
        }
        let clock = Task {
            try await Task.sleep(for: limit)
            answer.yield(.failure(GatewaySessionError.unavailable))
        }
        defer { clock.cancel() }
        for await first in answers { return try first.get() }
        throw CancellationError()
    }
}

/// Keeps nothing: no cache, no cookies. A redirect is not followed, so what is sent only goes to the build's host.
private final class GatewayNetwork: NSObject, GatewayTransport, URLSessionTaskDelegate {
    private let base: URL
    private let session: URLSession

    init(base: URL) {
        self.base = base
        let settings = URLSessionConfiguration.ephemeral
        settings.timeoutIntervalForRequest = 15
        session = URLSession(configuration: settings)
    }

    func send(_ request: GatewayRequest) async throws -> (Data, Int) {
        var call = URLRequest(url: base.appending(path: request.path))
        call.httpMethod = request.method
        if let body = request.body {
            call.httpBody = body
            call.setValue("application/json", forHTTPHeaderField: "Content-Type")
        }
        let (data, response) = try await session.data(for: call, delegate: self)
        guard let http = response as? HTTPURLResponse else { throw URLError(.badServerResponse) }
        return (data, http.statusCode)
    }

    func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse,
                    newRequest request: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) {
        completionHandler(nil)
    }
}

private struct DeviceAttestor: GatewayAttestor {
    var isSupported: Bool { DCAppAttestService.shared.isSupported }

    func generateKey() async throws -> String { try await DCAppAttestService.shared.generateKey() }

    func attest(keyID: String, clientDataHash: Data) async throws -> Data {
        do { return try await DCAppAttestService.shared.attestKey(keyID, clientDataHash: clientDataHash) }
        catch let error as DCError { throw Self.read(error) }
    }

    func assert(keyID: String, clientDataHash: Data) async throws -> Data {
        do { return try await DCAppAttestService.shared.generateAssertion(keyID, clientDataHash: clientDataHash) }
        catch let error as DCError { throw Self.read(error) }
    }

    /// A key Apple no longer knows (after a delete and reinstall, say) is replaced. A passing failure is not.
    private static func read(_ error: DCError) -> any Error {
        error.code == .invalidKey || error.code == .invalidInput ? GatewayAttestorError.invalidKey : error
    }
}

/// The key's id, on this device only.
private struct KeychainKeyStore: GatewayKeyStore {
    private var query: [CFString: Any] {
        [kSecClass: kSecClassGenericPassword,
         kSecAttrService: "daily-drill.gateway.app-attest",
         kSecAttrAccount: "coach#key-id",
         kSecUseDataProtectionKeychain: true]
    }

    func keyID() -> String? {
        var item = query
        item[kSecReturnData] = true
        item[kSecMatchLimit] = kSecMatchLimitOne
        var found: CFTypeRef?
        guard SecItemCopyMatching(item as CFDictionary, &found) == errSecSuccess, let data = found as? Data,
              !data.isEmpty else { return nil }
        return String(decoding: data, as: UTF8.self)
    }

    func save(keyID: String) {
        clear()
        var item = query
        item[kSecValueData] = Data(keyID.utf8)
        item[kSecAttrAccessible] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        SecItemAdd(item as CFDictionary, nil)
    }

    func clear() { SecItemDelete(query as CFDictionary) }
}
