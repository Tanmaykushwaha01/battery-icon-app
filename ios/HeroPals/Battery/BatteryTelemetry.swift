import Foundation
import UIKit

@objc(BatteryTelemetryModule)
public final class BatteryTelemetryModule: RCTEventEmitter {

  private var monitoring = false

  public override static func requiresMainQueueSetup() -> Bool { true }

  public override func supportedEvents() -> [String]! {
    return ["onBatteryTelemetryChanged"]
  }

  @objc
  public func getBatteryTelemetry(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    UIDevice.current.isBatteryMonitoringEnabled = true
    resolve(buildSnapshotJson())
  }

  @objc
  public func startMonitoring(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    if !monitoring {
      UIDevice.current.isBatteryMonitoringEnabled = true
      NotificationCenter.default.addObserver(
        self,
        selector: #selector(handleBatteryChange),
        name: UIDevice.batteryLevelDidChangeNotification,
        object: nil
      )
      NotificationCenter.default.addObserver(
        self,
        selector: #selector(handleBatteryChange),
        name: UIDevice.batteryStateDidChangeNotification,
        object: nil
      )
      NotificationCenter.default.addObserver(
        self,
        selector: #selector(handleBatteryChange),
        name: Notification.Name.NSProcessInfoPowerStateDidChange,
        object: nil
      )
      monitoring = true
    }
    resolve(true)
  }

  @objc
  public func stopMonitoring(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    if monitoring {
      NotificationCenter.default.removeObserver(self)
      monitoring = false
    }
    resolve(true)
  }

  @objc private func handleBatteryChange() {
    sendEvent(withName: "onBatteryTelemetryChanged", body: buildSnapshotJson())
  }

  private func buildSnapshotJson() -> String {
    let rawLevel = UIDevice.current.batteryLevel
    let level = rawLevel >= 0 ? Int(round(rawLevel * 100)) : 80
    let state = UIDevice.current.batteryState

    let chargingState: String
    switch state {
    case .charging: chargingState = "CHARGING_AC"
    case .full: chargingState = "FULL"
    case .unplugged: chargingState = "UNPLUGGED"
    default: chargingState = "UNKNOWN"
    }

    // iOS does not expose raw battery temperature via public API; approximate thermal safety state
    let approxTemp: Double
    switch ProcessInfo.processInfo.thermalState {
    case .nominal: approxTemp = 31.0
    case .fair: approxTemp = 37.5
    case .serious: approxTemp = 42.0
    case .critical: approxTemp = 45.5
    @unknown default: approxTemp = 31.0
    }

    let payload: [String: Any] = [
      "level": level,
      "chargingState": chargingState,
      "isCharging": state == .charging,
      "temperatureCelsius": approxTemp,
      "isLowPowerMode": ProcessInfo.processInfo.isLowPowerModeEnabled,
      "timestamp": Int64(Date().timeIntervalSince1970 * 1000),
    ]

    let data = (try? JSONSerialization.data(withJSONObject: payload)) ?? Data()
    return String(data: data, encoding: .utf8) ?? "{}"
  }
}
