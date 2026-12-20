import SwiftUI
import WidgetKit

struct BatteryWidgetEntry: TimelineEntry {
  let date: Date
  let level: Int
  let isCharging: Bool
  let emojiGlyph: String
  let petAvatar: String
}

struct BatteryWidgetProvider: TimelineProvider {
  func placeholder(in context: Context) -> BatteryWidgetEntry {
    BatteryWidgetEntry(date: .now, level: 88, isCharging: false, emojiGlyph: "🦸", petAvatar: "🤖")
  }

  func getSnapshot(in context: Context, completion: @escaping (BatteryWidgetEntry) -> Void) {
    completion(placeholder(in: context))
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<BatteryWidgetEntry>) -> Void) {
    let entry = placeholder(in: context)
    let next = Calendar.current.date(byAdding: .minute, value: 15, to: .now) ?? .now.addingTimeInterval(900)
    completion(Timeline(entries: [entry], policy: .after(next)))
  }
}

struct HeroPalsBatteryWidgetView: View {
  let entry: BatteryWidgetEntry

  var body: some View {
    VStack(spacing: 6) {
      HStack {
        Text(entry.petAvatar).font(.title3)
        Spacer()
        Text(entry.emojiGlyph).font(.title3)
      }
      Text("\(entry.level)%")
        .font(.system(size: 28, weight: .heavy, design: .rounded))
        .foregroundColor(entry.isCharging ? .cyan : .white)
      ProgressView(value: Double(entry.level) / 100.0)
        .tint(entry.isCharging ? .cyan : (entry.level <= 20 ? .red : .green))
    }
    .padding()
    .background(Color(red: 0.05, green: 0.08, blue: 0.14))
  }
}

@main
struct HeroPalsBatteryWidgetBundle: WidgetBundle {
  var body: some Widget {
    HeroPalsBatteryWidget()
    if #available(iOS 16.2, *) {
      BatteryLiveActivity()
    }
  }
}

struct HeroPalsBatteryWidget: Widget {
  let kind = "HeroPalsBatteryWidget"

  var body: some WidgetConfiguration {
    StaticConfiguration(kind: kind, provider: BatteryWidgetProvider()) { entry in
      HeroPalsBatteryWidgetView(entry: entry)
    }
    .configurationDisplayName("HeroPals Emoji Battery")
    .description("Shows your customized emoji battery level and hero companion.")
    .supportedFamilies([.systemSmall, .accessoryCircular, .accessoryRectangular])
  }
}
