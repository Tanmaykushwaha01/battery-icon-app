package com.heropals.battery

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.BatteryManager
import android.os.PowerManager
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule
import org.json.JSONObject

class BatteryTelemetryModule(private val ctx: ReactApplicationContext) :
    ReactContextBaseJavaModule(ctx) {

    override fun getName(): String = "BatteryTelemetryModule"

    private var monitoring = false

    private val batteryReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            if (intent == null) return
            emitSnapshot(intent)
        }
    }

    @ReactMethod
    fun getBatteryTelemetry(promise: Promise) {
        val intent = ctx.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
        promise.resolve(readSnapshot(intent).toString())
    }

    @ReactMethod
    fun startMonitoring(promise: Promise) {
        if (!monitoring) {
            ContextCompat.registerReceiver(
                ctx,
                batteryReceiver,
                IntentFilter().apply {
                    addAction(Intent.ACTION_BATTERY_CHANGED)
                    addAction(PowerManager.ACTION_POWER_SAVE_MODE_CHANGED)
                },
                ContextCompat.RECEIVER_NOT_EXPORTED
            )
            monitoring = true
        }
        promise.resolve(true)
    }

    @ReactMethod
    fun stopMonitoring(promise: Promise) {
        if (monitoring) {
            try { ctx.unregisterReceiver(batteryReceiver) } catch (_: Exception) {}
            monitoring = false
        }
        promise.resolve(true)
    }

    @ReactMethod fun addListener(eventName: String) {}
    @ReactMethod fun removeListeners(count: Int) {}

    private fun readSnapshot(intent: Intent?): JSONObject {
        val levelRaw = intent?.getIntExtra(BatteryManager.EXTRA_LEVEL, -1) ?: -1
        val scaleRaw = intent?.getIntExtra(BatteryManager.EXTRA_SCALE, 100) ?: 100
        val level = if (levelRaw >= 0 && scaleRaw > 0) (levelRaw * 100) / scaleRaw else 0

        val status = intent?.getIntExtra(BatteryManager.EXTRA_STATUS, BatteryManager.BATTERY_STATUS_UNKNOWN)
            ?: BatteryManager.BATTERY_STATUS_UNKNOWN
        val plugged = intent?.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) ?: 0
        val tempTenths = intent?.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, 300) ?: 300
        val voltageMv = intent?.getIntExtra(BatteryManager.EXTRA_VOLTAGE, 0) ?: 0

        val chargingState = when {
            status == BatteryManager.BATTERY_STATUS_FULL -> "FULL"
            plugged == BatteryManager.BATTERY_PLUGGED_AC -> "CHARGING_AC"
            plugged == BatteryManager.BATTERY_PLUGGED_USB -> "CHARGING_USB"
            plugged == BatteryManager.BATTERY_PLUGGED_WIRELESS -> "WIRELESS"
            status == BatteryManager.BATTERY_STATUS_DISCHARGING || plugged == 0 -> "UNPLUGGED"
            else -> "UNKNOWN"
        }

        val isCharging = status == BatteryManager.BATTERY_STATUS_CHARGING ||
            plugged == BatteryManager.BATTERY_PLUGGED_AC ||
            plugged == BatteryManager.BATTERY_PLUGGED_USB ||
            plugged == BatteryManager.BATTERY_PLUGGED_WIRELESS

        val pm = ctx.getSystemService(Context.POWER_SERVICE) as PowerManager
        return JSONObject()
            .put("level", level)
            .put("chargingState", chargingState)
            .put("isCharging", isCharging)
            .put("temperatureCelsius", tempTenths / 10.0)
            .put("isLowPowerMode", pm.isPowerSaveMode)
            .put("voltageMv", voltageMv)
            .put("timestamp", System.currentTimeMillis())
    }

    private fun emitSnapshot(intent: Intent) {
        ctx.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
            .emit("onBatteryTelemetryChanged", readSnapshot(intent).toString())
    }
}
