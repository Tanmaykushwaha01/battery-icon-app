package com.heropals.overlay

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import androidx.core.app.NotificationManagerCompat
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import org.json.JSONArray
import org.json.JSONObject

class OverlayBridgeModule(private val ctx: ReactApplicationContext) :
    ReactContextBaseJavaModule(ctx) {

    override fun getName(): String = "OverlayBridgeModule"

    @ReactMethod
    fun checkPermissions(promise: Promise) {
        val pm = ctx.getSystemService(Context.POWER_SERVICE) as PowerManager
        val status = JSONObject()
            .put("overlay", Settings.canDrawOverlays(ctx))
            .put("notifications", NotificationManagerCompat.from(ctx).areNotificationsEnabled())
            .put("batteryOptimizationExempt", pm.isIgnoringBatteryOptimizations(ctx.packageName))
            .put("accessibility", isAccessibilityEnabled())
            .put("liveActivities", false)
        promise.resolve(status.toString())
    }

    @ReactMethod
    fun requestOverlayPermission(promise: Promise) {
        if (Settings.canDrawOverlays(ctx)) {
            promise.resolve(true)
            return
        }
        val intent = Intent(
            Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
            Uri.parse("package:${ctx.packageName}")
        ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        ctx.startActivity(intent)
        promise.resolve(false)
    }

    @ReactMethod
    fun requestNotificationPermission(promise: Promise) {
        val intent = Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
            .putExtra(Settings.EXTRA_APP_PACKAGE, ctx.packageName)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        ctx.startActivity(intent)
        promise.resolve(NotificationManagerCompat.from(ctx).areNotificationsEnabled())
    }

    @ReactMethod
    fun requestBatteryOptimizationExemption(promise: Promise) {
        val intent = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS)
            .setData(Uri.parse("package:${ctx.packageName}"))
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        ctx.startActivity(intent)
        promise.resolve(true)
    }

    @ReactMethod
    fun openAccessibilitySettings(promise: Promise) {
        val intent = Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        ctx.startActivity(intent)
        promise.resolve(true)
    }

    @ReactMethod
    fun startShimejiOverlay(configJson: String, promise: Promise) {
        val intent = Intent(ctx, ShimejiOverlayService::class.java)
            .setAction(ShimejiOverlayService.ACTION_START)
            .putExtra(ShimejiOverlayService.EXTRA_CONFIG, configJson)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            ctx.startForegroundService(intent)
        } else {
            ctx.startService(intent)
        }
        promise.resolve(true)
    }

    @ReactMethod
    fun updateShimejiOverlay(configJson: String, promise: Promise) {
        val intent = Intent(ctx, ShimejiOverlayService::class.java)
            .setAction(ShimejiOverlayService.ACTION_UPDATE)
            .putExtra(ShimejiOverlayService.EXTRA_CONFIG, configJson)
        ctx.startService(intent)
        promise.resolve(true)
    }

    @ReactMethod
    fun stopShimejiOverlay(promise: Promise) {
        ctx.stopService(Intent(ctx, ShimejiOverlayService::class.java))
        promise.resolve(true)
    }

    @ReactMethod
    fun setOverlayPaused(paused: Boolean, promise: Promise) {
        val intent = Intent(ctx, ShimejiOverlayService::class.java)
            .setAction(ShimejiOverlayService.ACTION_SET_PAUSED)
            .putExtra(ShimejiOverlayService.EXTRA_PAUSED, paused)
        ctx.startService(intent)
        promise.resolve(true)
    }

    @ReactMethod
    fun updateStatusBarBatteryOverlay(configJson: String, promise: Promise) {
        val intent = Intent(ctx, ShimejiOverlayService::class.java)
            .setAction(ShimejiOverlayService.ACTION_UPDATE_BATTERY)
            .putExtra(ShimejiOverlayService.EXTRA_CONFIG, configJson)
        ctx.startService(intent)
        promise.resolve(true)
    }

    @ReactMethod
    fun setExcludedPackages(packagesJson: String, promise: Promise) {
        val arr = JSONArray(packagesJson)
        val set = mutableSetOf<String>()
        for (i in 0 until arr.length()) set.add(arr.getString(i))
        ShimejiOverlayService.excludedPackages = set
        promise.resolve(true)
    }

    @ReactMethod
    fun getInstalledAppPackages(promise: Promise) {
        promise.resolve("[]")
    }

    // iOS-only equivalents gracefully no-op on Android
    @ReactMethod fun startOrUpdateLiveActivity(stateJson: String, promise: Promise) = promise.resolve(false)
    @ReactMethod fun endLiveActivity(promise: Promise) = promise.resolve(false)
    @ReactMethod fun reloadBatteryWidgets(promise: Promise) = promise.resolve(false)
    @ReactMethod fun startPiPFloatingPet(configJson: String, promise: Promise) = promise.resolve(false)
    @ReactMethod fun stopPiPFloatingPet(promise: Promise) = promise.resolve(false)

    private fun isAccessibilityEnabled(): Boolean {
        val enabled = Settings.Secure.getString(
            ctx.contentResolver,
            Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
        ) ?: return false
        return enabled.contains(AppExclusionAccessibilityService::class.java.name)
    }
}
