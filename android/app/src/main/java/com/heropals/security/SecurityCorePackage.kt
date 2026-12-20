package com.heropals.security

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager
import com.heropals.battery.BatteryTelemetryModule
import com.heropals.overlay.OverlayBridgeModule

class SecurityCorePackage : ReactPackage {
    override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> =
        listOf(
            SecurityCoreModule(reactContext),
            OverlayBridgeModule(reactContext),
            BatteryTelemetryModule(reactContext)
        )

    override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> =
        emptyList()
}
