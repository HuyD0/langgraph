import SwiftUI
import WebKit

@main
struct DailyDrillApp: App {
    @State private var look: ColorScheme?
    @State private var lesson: CoachLesson?

    var body: some Scene {
        WindowGroup {
            if let page = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "Course") {
                ZStack {
                    Color(uiColor: .systemBackground).ignoresSafeArea()
                    CourseView(page: page, look: $look, lesson: $lesson)
                    if look == nil {
                        ProgressView("Opening Daily Drill…")
                    }
                }
                .preferredColorScheme(look ?? .dark)
                #if LESSON_COACH
                .sheet(item: $lesson) { CoachSheet(lesson: $0) }
                #endif
            } else {
                ContentUnavailableView("Lessons unavailable", systemImage: "book.closed",
                    description: Text("Reinstall Daily Drill to restore the lesson files."))
            }
        }
    }
}

private struct CourseView: UIViewRepresentable {
    let page: URL
    @Binding var look: ColorScheme?
    @Binding var lesson: CoachLesson?

    func makeCoordinator() -> Navigation { Navigation(page: page, look: $look, lesson: $lesson) }

    func makeUIView(context: Context) -> WKWebView {
        // Keep WebKit's persistent store for study items, progress and the chosen look.
        let configuration = WKWebViewConfiguration()
        // Without this, iPhone opens the deck's cab window clip in the full-screen video player.
        // The page's own playsinline is ignored until the app allows it.
        configuration.allowsInlineMediaPlayback = true
        #if DEBUG
        // UI tests can relaunch the app without touching the learner's progress.
        if let key = ProcessInfo.processInfo.environment["DRILL_TEST_STORE"], let id = UUID(uuidString: key) {
            configuration.websiteDataStore = WKWebsiteDataStore(forIdentifier: id)
        }
        #endif
        // Let the status bar and home indicator follow the look chosen in the Notebook.
        let appearance = WKUserScript(source: """
            const root = document.documentElement;
            function updateLook() {
                window.webkit.messageHandlers.look.postMessage(root.dataset.theme || "dusk");
            }
            new MutationObserver(updateLook).observe(root, {attributeFilter: ["data-theme"]});
            updateLook();
            """, injectionTime: .atDocumentEnd, forMainFrameOnly: true, in: .defaultClient)
        configuration.userContentController.addUserScript(appearance)
        configuration.userContentController.add(context.coordinator, contentWorld: .defaultClient, name: "look")
        #if LESSON_COACH
        if CoachCatalog.bundled != nil {
            // Only a real tap can open the native sheet. No function for sending text to a model
            // is available to page scripts, frames or the platform deck.
            let open = WKUserScript(source: """
                for (const coach of document.querySelectorAll("#openCoach, #projectCoach")) {
                    coach.dataset.native = "true";
                    coach.addEventListener("click", event => {
                        if (event.isTrusted && !coach.hidden && coach.dataset.lesson)
                            window.webkit.messageHandlers.coach.postMessage(coach.dataset.lesson);
                    });
                }
                """, injectionTime: .atDocumentEnd, forMainFrameOnly: true, in: .defaultClient)
            configuration.userContentController.addUserScript(open)
            configuration.userContentController.add(context.coordinator, contentWorld: .defaultClient, name: "coach")
        }
        #endif
        let view = WKWebView(frame: .zero, configuration: configuration)
        view.isOpaque = false
        view.navigationDelegate = context.coordinator
        view.allowsBackForwardNavigationGestures = true
        view.scrollView.keyboardDismissMode = .interactive
        view.loadFileURL(page, allowingReadAccessTo: page.deletingLastPathComponent())
        return view
    }

    func updateUIView(_ view: WKWebView, context: Context) {}

    final class Navigation: NSObject, WKNavigationDelegate, WKScriptMessageHandler {
        private let page: URL
        @Binding private var look: ColorScheme?
        @Binding private var lesson: CoachLesson?

        init(page: URL, look: Binding<ColorScheme?>, lesson: Binding<CoachLesson?>) {
            self.page = page
            _look = look
            _lesson = lesson
        }

        func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
            guard message.frameInfo.isMainFrame else { return }
            if message.name == "look" {
                look = (message.body as? String) == "light" ? .light : .dark
            }
            #if LESSON_COACH
            if message.name == "coach", lesson == nil, let url = message.frameInfo.request.url,
               url.isFileURL, url.standardizedFileURL.path == page.standardizedFileURL.path,
               let id = message.body as? String, let known = CoachCatalog.bundled?.lessons[id] {
                lesson = known
            }
            #endif
        }

        func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                     decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            guard let url = action.request.url else { return decisionHandler(.cancel) }
            if url.isFileURL {
                decisionHandler(.allow)
            } else {
                decisionHandler(.cancel)
                // Sources open in the default browser, leaving the learner's place intact.
                if action.navigationType == .linkActivated, ["https", "http"].contains(url.scheme) {
                    UIApplication.shared.open(url)
                }
            }
        }

        func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
            webView.reload()
        }
    }
}
