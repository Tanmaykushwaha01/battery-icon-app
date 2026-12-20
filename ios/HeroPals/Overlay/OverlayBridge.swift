import Foundation
import ActivityKit
import WidgetKit
import UserNotifications

@objc(OverlayBridgeModule)
public final class OverlayBridgeModule: NSObject {

  private let pip = PiPPetController()

  @objc public static func requiresMainQueueSetup() -> Bool { true }

  @objc
  public func checkPermissions(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    UNUserNotificationCenter.current().getNotificationSettings { settings in
      let liveEnabled: Bool
      if #available(iOS 16.2, *) {
        liveEnabled = ActivityAuthorizationInfo().areActivitiesEnabled
      } else {
        liveEnabled = false
      }
      let status: [String: Any] = [
        "overlay": true, // PiP available inside app / floating window
        "notifications": settings.authorizationStatus == .authorized,
        "batteryOptimizationExempt": true,
        "accessibility": false,
        "liveActivities": liveEnabled,
      ]
      let data = (try? JSONSerialization.data(withJSONObject: status)) ?? Data()
      resolve(String(data: data, encoding: .utf8) ?? "{}")
    }
  }

  @objc
  public func requestNotificationPermission(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .badge, .sound]) { granted, _ in
      resolve(granted)
    }
  }

  @objc
  public func startOrUpdateLiveActivity(
    _ stateJson: String,
    resolver resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    guard #available(iOS 16.2, *) else {
      resolve(false)
      return
    }
    guard
      let data = stateJson.data(using: .utf8),
      let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
      let tel = obj["telemetry"] as? [String: Any]
    else {
      resolve(false)
      return
    }

    let level = tel["level"] as? Int ?? 80
    let isCharging = tel["isCharging"] as? Bool ?? false
    let moodGlyph = isCharging ? "⚡" : (level > 80 ? "🦸" : level > 50 ? "🛡️" : level > 20 ? "⚔️" : "💥")
    let state = HeroPalsBatteryAttributes.ContentState(
      batteryLevel: level,
      isCharging: isCharging,
      emojiGlyph: moodGlyph,
      petAvatar: "🤖",
      moodLabel: isCharging ? "Powering Up" : (level > 20 ? "Active" : "Critical")
    )

    if let existing = Activity<HeroPalsBatteryAttributes>.activities.first {
      Task {
        await existing.update(using: state)
        resolve(true)
      }
    } else {
      do {
        _ = try Activity.request(
          attributes: HeroPalsBatteryAttributes(companionName: "HeroPals Core"),
          content: ActivityContent(state: state, staleDate: nil),
          pushType: nil
        )
        resolve(true)
      } catch {
        resolve(false)
      }
    }
  }

  @objc
  public func endLiveActivity(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    guard #available(iOS 16.2, *) else {
      resolve(false)
      return
    }
    Task {
      for activity in Activity<HeroPalsBatteryAttributes>.activities {
        await activity.end(nil, dismissalPolicy: .immediate)
      }
      resolve(true)
    }
  }

  @objc
  public func reloadBatteryWidgets(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    WidgetCenter.shared.reloadAllTimelines()
    resolve(true)
  }

  @objc
  public func startPiPFloatingPet(
    _ configJson: String,
    resolver resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    DispatchQueue.main.async {
      resolve(self.pip.start(configJson: configJson))
    }
  }

  @objc
  public func stopPiPFloatingPet(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    DispatchQueue.main.async {
      self.pip.stop()
      resolve(true)
    }
  }

  // Android-only methods safely resolve false on iOS
  @objc public func requestOverlayPermission(_ resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) { resolve(true) }
  @objc public func requestBatteryOptimizationExemption(_ resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) { resolve(true) }
  @objc public func openAccessibilitySettings(_ resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) { resolve(false) }
  @objc public func startShimejiOverlay(_ configJson: String, resolver resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) { resolve(false) }
  @objc public func updateShimejiOverlay(_ configJson: String, resolver resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) { resolve(false) }
  @objc public func stopShimejiOverlay(_ resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) { resolve(false) }
  @objc public func setOverlayPaused(_ paused: Bool, resolver resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) { resolve(false) }
  @objc public func updateStatusBarBatteryOverlay(_ configJson: String, resolver resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) { resolve(false) }
  @objc public func setExcludedPackages(_ packagesJson: String, resolver resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) { resolve(false) }
  @objc public func getInstalledAppPackages(_ resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) { resolve("[]") }
}
