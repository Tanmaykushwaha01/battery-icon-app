package com.heropals.overlay

import android.content.Context
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.provider.Settings
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.TextView
import org.json.JSONObject

/**
 * Native top status-bar Emoji Battery pill overlay with configurable X/Y offsets
 * to align cleanly around punch-hole cameras and notches.
 */
class StatusBarBatteryOverlay(
    private val context: Context,
    private val windowManager: WindowManager
) {
    private var pillView: TextView? = null
    private var layoutParams: WindowManager.LayoutParams? = null

    fun updateFromJson(configJson: String) {
        if (!Settings.canDrawOverlays(context)) return
        try {
            val json = JSONObject(configJson)
            val enabled = json.optBoolean("enableStatusBarOverlay", true)
            if (!enabled) {
                remove()
                return
            }
            val offsetX = dp(json.optInt("overlayOffsetX", 0))
            val offsetY = dp(json.optInt("overlayOffsetY", 6))
            val opacity = json.optDouble("overlayOpacity", 0.94).toFloat()
            val style = json.optString("style", "HERO_MASK")
            val badgeText = when (style) {
                "CLASSIC_EMOJI" -> "😊 84%"
                "CHIBI_PET" -> "🐱 84%"
                "NEON_CYBER" -> "💎 84%"
                "MINIMAL" -> "◕ 84%"
                else -> "🛡️ 84%"
            }

            if (pillView == null) {
                val params = WindowManager.LayoutParams(
                    WindowManager.LayoutParams.WRAP_CONTENT,
                    WindowManager.LayoutParams.WRAP_CONTENT,
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                    } else {
                        @Suppress("DEPRECATION")
                        WindowManager.LayoutParams.TYPE_PHONE
                    },
                    WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                        WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE or
                        WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
                    PixelFormat.TRANSLUCENT
                ).apply {
                    gravity = Gravity.TOP or Gravity.END
                    x = dp(12) + offsetX
                    y = offsetY
                }

                val tv = TextView(context).apply {
                    text = badgeText
                    setTextColor(Color.WHITE)
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
                    alpha = opacity
                    setPadding(dp(8), dp(2), dp(8), dp(2))
                    background = GradientDrawable().apply {
                        cornerRadius = dp(999).toFloat()
                        setColor(Color.parseColor("#E60F172A"))
                        setStroke(dp(1), Color.parseColor("#38BDF8"))
                    }
                }
                windowManager.addView(tv, params)
                pillView = tv
                layoutParams = params
            } else {
                pillView?.text = badgeText
                pillView?.alpha = opacity
                layoutParams?.let {
                    it.x = dp(12) + offsetX
                    it.y = offsetY
                    windowManager.updateViewLayout(pillView, it)
                }
            }
        } catch (_: Exception) {
            // Safe ignore
        }
    }

    fun setVisible(visible: Boolean) {
        pillView?.visibility = if (visible) View.VISIBLE else View.GONE
    }

    fun remove() {
        pillView?.let {
            try { windowManager.removeView(it) } catch (_: Exception) {}
        }
        pillView = null
        layoutParams = null
    }

    private fun dp(value: Int): Int =
        TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP,
            value.toFloat(),
            context.resources.displayMetrics
        ).toInt()
}
