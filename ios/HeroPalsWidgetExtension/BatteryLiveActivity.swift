import ActivityKit
import SwiftUI
import WidgetKit

@available(iOS 16.2, *)
public struct BatteryLiveActivity: Widget {
  public init() {}

  public var body: some WidgetConfiguration {
    ActivityConfiguration(for: HeroPalsBatteryAttributes.self) { context in
      // Lock Screen / Banner Live Activity
      HStack(spacing: 12) {
        Text(context.state.petAvatar)
          .font(.system(size: 30))
        VStack(alignment: .leading, spacing: 2) {
          Text("\(context.state.emojiGlyph) \(context.state.moodLabel)")
            .font(.headline)
            .foregroundColor(.white)
          ProgressView(value: Double(context.state.batteryLevel) / 100.0)
            .tint(context.state.isCharging ? .cyan : (context.state.batteryLevel <= 20 ? .red : .green))
        }
        Spacer()
        Text("\(context.state.batteryLevel)%")
          .font(.title2.bold())
          .foregroundColor(context.state.isCharging ? .cyan : .white)
      }
      .padding()
      .background(Color(red: 0.05, green: 0.08, blue: 0.14))
    } dynamicIsland: { context in
      DynamicIsland {
        DynamicIslandExpandedRegion(.leading) {
          Text(context.state.petAvatar).font(.title2)
        }
        DynamicIslandExpandedRegion(.trailing) {
          Text("\(context.state.emojiGlyph) \(context.state.batteryLevel)%")
            .font(.headline.bold())
            .foregroundColor(context.state.isCharging ? .cyan : .green)
        }
        DynamicIslandExpandedRegion(.bottom) {
          ProgressView(value: Double(context.state.batteryLevel) / 100.0)
            .tint(context.state.isCharging ? .cyan : .green)
            .padding(.horizontal)
        }
      } compactLeading: {
        Text(context.state.petAvatar)
      } compactTrailing: {
        Text("\(context.state.emojiGlyph)\(context.state.batteryLevel)%")
          .font(.caption2.bold())
          .foregroundColor(context.state.isCharging ? .cyan : .white)
      } minimal: {
        Text(context.state.emojiGlyph)
      }
    }
  }
}
