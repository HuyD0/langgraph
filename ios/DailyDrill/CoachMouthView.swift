#if LESSON_COACH
import SwiftUI
import UIKit

/// Cut-outs of the painted sheet for the moving mouth. Each is made once, the first time it is used.
enum CoachMouthCuts {
    /// The painted grin, cut from the lower left square. It moves as a jaw, so the teeth are never drawn over.
    static let grin: UIImage? = {
        guard let cell = CoachPortraits.faces[.delight]?.cgImage else { return nil }
        let cut = CoachExpression.delight.mouth.cut
        let width = CGFloat(cell.width), height = CGFloat(cell.height)
        let pixels = CGRect(x: cut.minX * width, y: cut.minY * height,
                            width: cut.width * width, height: cut.height * height).integral
        guard let crop = cell.cropping(to: pixels) else { return nil }
        return UIImage(cgImage: crop)
    }()
}

/// The moving mouth, drawn over the face on screen only while its clip plays. It reads the playback clock on
/// each frame, so only this small view redraws, never the sheet. VoiceOver never sees it.
struct CoachMouthOverlay: View {
    let line: CoachLine
    let voice: CoachVoicePlayer
    let expression: CoachExpression

    var body: some View {
        TimelineView(.animation(minimumInterval: 1.0 / 30)) { _ in
            CoachMouthFrame(spec: expression.mouth,
                            openness: CoachLipSync.openness(at: voice.clock, mouth: line.mouth),
                            grin: CoachMouthCuts.grin)
        }
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }
}

/// Places the mouth on the square. At rest (openness 0) an opening has no height and draws nothing, and the grin is unchanged.
private struct CoachMouthFrame: View {
    let spec: CoachMouthSpec
    let openness: Double
    let grin: UIImage?

    var body: some View {
        GeometryReader { proxy in
            if spec.style == .grin {
                grinView(in: proxy.size)
            } else {
                openingView(in: proxy.size)
            }
        }
    }

    /// A thin, tapered opening that follows the lip line: its top edge is the lip, its lower edge drops by at most
    /// the painted opening. The height is scaled, never faded, so a near-zero opening cannot flicker.
    private func openingView(in size: CGSize) -> some View {
        let width = spec.size.width * size.width
        let maxHeight = spec.size.height * size.height
        return CoachLipOpening(openness: openness)
            .fill(LinearGradient(colors: [Color(red: 0.10, green: 0.03, blue: 0.04),
                                          Color(red: 0.30, green: 0.12, blue: 0.12)],
                                 startPoint: .top, endPoint: .bottom))
            .frame(width: width, height: maxHeight)
            .rotationEffect(.degrees(-spec.tilt))
            // The frame's top middle sits on the lip line, and the rotation turns about the frame's centre.
            .position(x: spec.center.x * size.width, y: spec.center.y * size.height + maxHeight / 2)
            .accessibilityHidden(true)
    }

    /// The painted grin, cut out and lowered from its top edge, with soft edges so the seam does not show.
    @ViewBuilder
    private func grinView(in size: CGSize) -> some View {
        if let grin {
            let cut = spec.cut
            let width = cut.width * size.width, height = cut.height * size.height
            Image(uiImage: grin)
                .resizable()
                .frame(width: width, height: height)
                .mask(Ellipse().fill(Color.white).blur(radius: 2))
                .scaleEffect(y: 1 + 0.25 * openness, anchor: .top)
                .position(x: cut.midX * size.width, y: cut.minY * size.height + height / 2)
        }
    }
}

/// One speaking opening: thin corners at the lip line, a slightly curved upper lip and a lower edge that drops by
/// `openness` of the rectangle's height. At openness 0 the path has no area, so nothing is drawn.
struct CoachLipOpening: Shape {
    var openness: Double

    func path(in rect: CGRect) -> Path {
        let drop = rect.height * min(1, max(0, openness))
        func point(_ x: CGFloat, _ y: CGFloat) -> CGPoint {
            CGPoint(x: rect.minX + x * rect.width, y: rect.minY + y)
        }
        var path = Path()
        let left = point(0, 0), right = point(1, 0), low = point(0.5, drop)
        path.move(to: left)
        // Upper lip: a gentle bow that scales with the opening, so the closed mouth is a plain line.
        path.addQuadCurve(to: right, control: point(0.5, -0.25 * drop))
        // Lower lip, right side then left side: rounded and drawn to a point at each corner.
        path.addCurve(to: low, control1: point(0.9, 0.85 * drop), control2: point(0.7, 1.05 * drop))
        path.addCurve(to: left, control1: point(0.3, 1.05 * drop), control2: point(0.1, 0.85 * drop))
        path.closeSubpath()
        return path
    }
}
#endif
