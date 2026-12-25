import AVFoundation
import Foundation

/// The six short prerecorded reactions. Each raw value is also the name of its .mp3 in the CoachVoice folder.
/// Dynamic replies are never spoken: only these clips are.
enum CoachVoiceKey: String, CaseIterable {
    /// Ready when the sheet opens. It plays only after the learner presses Play.
    case welcome
    /// After the coach asks a quiz question.
    case quiz
    /// After an example was asked for, while the coach explains.
    case example
    /// After a clue.
    case clue
    /// After a clear, fully correct answer to the coach's quiz.
    case correct
    /// After any other explanation.
    case explain

    /// The face that goes with the clip. The welcome and the quiz keep the listening face.
    var expression: CoachExpression {
        switch self {
        case .welcome, .quiz: return .listening
        case .clue: return .clue
        case .correct: return .delight
        case .example, .explain: return .explaining
        }
    }

    /// The clip for one successful reply, or nil. Only a usual reply is judged. A quiz request keeps the
    /// listening face, and a neutral face stays silent, so an ambiguous reply is never spoken.
    static func forReply(_ reply: String, request: CoachRequest, expression: CoachExpression) -> CoachVoiceKey? {
        guard CoachExpression.isUsual(reply) else { return nil }
        // A quiz request speaks only when the reply really is a question. Otherwise it stays silent.
        if request == .quiz {
            return expression == .listening && CoachExpression.quizWasAsked(request: request, reply: reply) ? .quiz : nil
        }
        switch expression {
        case .clue: return .clue
        case .delight: return .correct
        case .explaining: return request == .example ? .example : .explain
        case .listening: return nil
        }
    }
}

/// One clip as the app shows and times it. The text is the caption, word for word.
struct CoachLine: Equatable {
    let key: CoachVoiceKey
    let text: String
    /// Seconds into the clip when the mouth is open, as closed ranges. Silence between them keeps the mouth shut.
    let mouth: [ClosedRange<Double>]
}

/// The mouth's openness at one moment of a clip, from 0 (shut) to 1 (open). It is a pure function of the
/// playback clock, so it can be tested without any audio.
enum CoachLipSync {
    /// One span is one syllable. The mouth opens once, reaches fully open at the middle and closes once, with a
    /// smooth curve that starts and ends at rest. The span sets its own attack and release, so a short one is never cut off.
    static func openness(at time: Double, mouth: [ClosedRange<Double>]) -> Double {
        guard time.isFinite,
              let span = mouth.first(where: { time > $0.lowerBound && time < $0.upperBound }) else { return 0 }
        let length = span.upperBound - span.lowerBound
        guard length > 0 else { return 0 }
        let progress = (time - span.lowerBound) / length
        let wave = sin(Double.pi * progress)
        return wave * wave
    }
}

/// The clips the app can speak. A clip counts only when its audio, its words and its timing are all present
/// and valid. Anything missing or invalid is dropped on its own, quietly, and the app shows no voice for it.
struct CoachVoiceLibrary {
    static let folder = "CoachVoice"

    private let lines: [CoachVoiceKey: CoachLine]
    private let files: [CoachVoiceKey: URL]

    init(lines: [CoachVoiceKey: CoachLine], files: [CoachVoiceKey: URL]) {
        self.lines = lines
        self.files = files
    }

    static let bundled = load(from: Bundle(for: CoachVoicePlayer.self))

    var isEmpty: Bool { lines.isEmpty }

    func line(_ key: CoachVoiceKey) -> CoachLine? { lines[key] }

    func url(for key: CoachVoiceKey) -> URL? { files[key] }

    static func load(from bundle: Bundle) -> CoachVoiceLibrary {
        var audio: [CoachVoiceKey: URL] = [:]
        for key in CoachVoiceKey.allCases {
            if let url = bundle.url(forResource: key.rawValue, withExtension: "mp3", subdirectory: folder) {
                audio[key] = url
            }
        }
        guard let index = bundle.url(forResource: "lines", withExtension: "json", subdirectory: folder),
              let data = try? Data(contentsOf: index) else {
            return CoachVoiceLibrary(lines: [:], files: [:])
        }
        let parsed = parse(data).filter { audio[$0.key] != nil }
        return CoachVoiceLibrary(lines: parsed, files: audio.filter { parsed[$0.key] != nil })
    }

    /// Reads lines.json: a dictionary of key to { "text", "mouth" }. An entry that is malformed is dropped
    /// alone. Unknown keys are ignored.
    static func parse(_ data: Data) -> [CoachVoiceKey: CoachLine] {
        guard let object = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { return [:] }
        var lines: [CoachVoiceKey: CoachLine] = [:]
        for (name, value) in object {
            guard let key = CoachVoiceKey(rawValue: name),
                  let entry = value as? [String: Any],
                  let text = entry["text"] as? String,
                  !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty,
                  let pairs = seconds(entry["mouth"]),
                  let mouth = ranges(pairs) else { continue }
            lines[key] = CoachLine(key: key, text: text, mouth: mouth)
        }
        return lines
    }

    /// The JSON as numbers: an array of [start, end] pairs. A JSON boolean is not a time, so it spoils the entry.
    static func seconds(_ value: Any?) -> [[Double]]? {
        guard let pairs = value as? [[Any]] else { return nil }
        var out: [[Double]] = []
        for pair in pairs {
            var numbers: [Double] = []
            for item in pair {
                guard let number = item as? NSNumber, CFGetTypeID(number) != CFBooleanGetTypeID() else { return nil }
                numbers.append(number.doubleValue)
            }
            out.append(numbers)
        }
        return out
    }

    /// Each pair must be [start, end] with 0 <= start < end, in seconds. The pairs must be in time order and must not
    /// overlap, so each syllable is one opening. One bad pair spoils the entry.
    static func ranges(_ pairs: [[Double]]) -> [ClosedRange<Double>]? {
        var out: [ClosedRange<Double>] = []
        var previousEnd = 0.0
        for pair in pairs {
            guard pair.count == 2, pair[0].isFinite, pair[1].isFinite, pair[0] >= 0, pair[0] < pair[1],
                  pair[0] >= previousEnd else { return nil }
            out.append(pair[0]...pair[1])
            previousEnd = pair[1]
        }
        return out
    }
}

/// What the Play control does and what the sheet shows, with no audio in it. The player applies these changes.
struct CoachVoiceState: Equatable {
    enum Control: Equatable { case play, replay, stop, unavailable }
    enum Action: Equatable { case none, start(CoachLine), stop }

    /// The line the control acts on: the welcome first, then the latest successful reply.
    private(set) var current: CoachLine?
    /// Whether `current` has started at least once, which turns Play into Replay.
    private(set) var spoken = false
    /// Non-nil only while a clip is playing. Its text is the caption.
    private(set) var speaking: CoachLine?
    /// Set by Play or Replay. Later successful replies then speak on their own until Stop, Turn off or exit.
    private(set) var optedIn = false

    init(welcome: CoachLine?) {
        current = welcome
    }

    var control: Control {
        if speaking != nil { return .stop }
        guard current != nil else { return .unavailable }
        return spoken ? .replay : .play
    }

    /// Play, Replay or Stop. Play and Replay opt in. Stop also opts out, so no later reply speaks.
    mutating func tapControl() -> Action {
        if speaking != nil {
            speaking = nil
            optedIn = false
            return .stop
        }
        guard let current else { return .none }
        optedIn = true
        return .start(begin(current))
    }

    /// A successful reply. Its line replaces the old one. It starts at once only after the learner has opted in.
    /// Returns the line to start, if any. A nil line (an ambiguous reply) is never spoken.
    mutating func replace(with line: CoachLine?, speak: Bool = true) -> CoachLine? {
        speaking = nil
        current = line
        spoken = false
        guard speak, optedIn, let line else { return nil }
        return begin(line)
    }

    /// A question was sent: the old line is withdrawn, so it cannot be spoken or replayed while the reply is pending.
    mutating func withdraw() {
        speaking = nil
        current = nil
        spoken = false
    }

    /// Clear: the welcome comes back as the line to play, and nothing starts by itself.
    mutating func reset(to welcome: CoachLine?) {
        speaking = nil
        current = welcome
        spoken = false
    }

    /// The clip ended, or it could not start. Opt-in stays.
    mutating func finished() {
        speaking = nil
    }

    /// Silence now, for a new question, the sheet closing in the background, or an interruption. Opt-in and
    /// the current line stay, so Replay still works.
    mutating func interrupt() {
        speaking = nil
    }

    /// Turn voice off for later replies, and silence now.
    mutating func optOut() {
        speaking = nil
        optedIn = false
    }

    private mutating func begin(_ line: CoachLine) -> CoachLine {
        speaking = line
        spoken = true
        return line
    }
}

/// Plays the clips with AVAudioPlayer and keeps the sheet's voice state. It changes no audio session
/// settings and uses the app's default playback. It is used on the main thread, as SwiftUI does.
final class CoachVoicePlayer: NSObject, ObservableObject, AVAudioPlayerDelegate {
    @Published private(set) var state: CoachVoiceState
    let library: CoachVoiceLibrary

    private var player: AVAudioPlayer?
    private var interruption: NSObjectProtocol?
    /// Bumped by every silence. A preparation that finishes with an older value does nothing.
    private var generation = 0

    init(library: CoachVoiceLibrary = .bundled) {
        self.library = library
        state = CoachVoiceState(welcome: library.line(.welcome))
        super.init()
        if #available(iOS 27.0, *) {
            // The app going inactive silences the clip. The session itself is left as the app set it.
            interruption = NotificationCenter.default.addObserver(
                forName: AVAudioSession.didBecomeInactiveNotification, object: nil, queue: .main
            ) { [weak self] _ in
                self?.interrupt()
            }
        } else {
            // iOS 17 to 26: the interruption notification, which iOS 27 deprecates.
            interruption = NotificationCenter.default.addObserver(
                forName: AVAudioSession.interruptionNotification, object: nil, queue: .main
            ) { [weak self] note in
                let kind = (note.userInfo?[AVAudioSessionInterruptionTypeKey] as? NSNumber)?.uintValue
                if kind == AVAudioSession.InterruptionType.began.rawValue { self?.interrupt() }
            }
        }
    }

    deinit {
        silence()
        if let interruption { NotificationCenter.default.removeObserver(interruption) }
    }

    /// Seconds into the clip that is playing. The mouth reads this on each frame, so it is never published.
    var clock: TimeInterval { player?.currentTime ?? 0 }

    func tapControl() {
        switch state.tapControl() {
        case .none: break
        case .stop: silence()
        case .start(let line): play(line)
        }
    }

    /// A question was sent: the old clip stops and its line is withdrawn, so nothing stale can replay.
    func withdrawLine() {
        silence()
        state.withdraw()
    }

    /// A successful reply's line. The previous clip stops first. With `speak` false (the app is not active) the
    /// line is shown and Play can start it, but nothing starts by itself.
    func showReply(_ line: CoachLine?, speak: Bool = true) {
        silence()
        if let line = state.replace(with: line, speak: speak) { play(line) }
    }

    func reset(to welcome: CoachLine?) {
        silence()
        state.reset(to: welcome)
    }

    /// A new question, the app going to the background or an interruption: silence now, keep opt-in.
    func interrupt() {
        silence()
        state.interrupt()
    }

    /// Turn voice off for later replies.
    func optOut() {
        silence()
        state.optOut()
    }

    private func play(_ line: CoachLine) {
        silence()
        // Preparing the clip happens off the main thread, so the main run loop never waits on it. The background
        // work touches only the local URL and the new player, never self. The clip starts on the main thread only if
        // no silence happened in the meantime. A clip that was superseded before the handoff is dropped unplayed.
        let token = generation
        let url = library.url(for: line.key)
        DispatchQueue.global(qos: .userInitiated).async { [weak self] in
            let prepared: AVAudioPlayer? = {
                guard let url, let clip = try? AVAudioPlayer(contentsOf: url), clip.prepareToPlay() else { return nil }
                return clip
            }()
            DispatchQueue.main.async { [weak self] in
                guard let self, token == self.generation else { return }
                guard let prepared else {
                    // Missing or unreadable audio: show Replay and no mouth.
                    self.state.finished()
                    return
                }
                self.startClip(prepared)
            }
        }
    }

    /// Starts a prepared clip on the main thread. Only called after the generation check passes. A clip that
    /// cannot start is a quiet no-op: the caption is withdrawn and no error is shown.
    private func startClip(_ clip: AVAudioPlayer) {
        clip.delegate = self
        guard clip.play() else {
            state.finished()
            return
        }
        player = clip
    }

    private func silence() {
        generation += 1
        player?.stop()
        player = nil
    }

    func audioPlayerDidFinishPlaying(_ clip: AVAudioPlayer, successfully flag: Bool) {
        finish(clip)
    }

    func audioPlayerDecodeErrorDidOccur(_ clip: AVAudioPlayer, error: Error?) {
        finish(clip)
    }

    private func finish(_ clip: AVAudioPlayer) {
        guard clip === player else { return }
        player = nil
        state.finished()
    }
}
