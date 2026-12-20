import Foundation
import ActivityKit

public struct HeroPalsBatteryAttributes: ActivityAttributes {
  public struct ContentState: Codable, Hashable {
    public var batteryLevel: Int
    public var isCharging: Bool
    public var emojiGlyph: String
    public var petAvatar: String
    public var moodLabel: String

    public init(batteryLevel: Int, isCharging: Bool, emojiGlyph: String, petAvatar: String, moodLabel: String) {
      self.batteryLevel = batteryLevel
      self.isCharging = isCharging
      self.emojiGlyph = emojiGlyph
      self.petAvatar = petAvatar
      self.moodLabel = moodLabel
    }
  }

  public var companionName: String

  public init(companionName: String) {
    self.companionName = companionName
  }
}
