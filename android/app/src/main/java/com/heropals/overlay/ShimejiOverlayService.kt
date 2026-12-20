package com.heropals.overlay

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.res.Configuration
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.provider.Settings
import android.util.TypedValue
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.widget.TextView
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import com.heropals.MainActivity
import org.json.JSONObject

/**
 * Foreground Service managing system-wide floating Shimeji pets over other apps
 * using WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY with
 * FLAG_NOT_FOCUSABLE | FLAG_LAYOUT_NO_LIMITS so empty screen touches pass through.
 */
class ShimejiOverlayService : Service() {

    private lateinit var windowManager: WindowManager
    private var petView: View? = null
    private var petParams: WindowManager.LayoutParams? = null
    private var batteryOverlay: StatusBarBatteryOverlay? = null
    private val handler = Handler(Looper.getMainLooper())

    private var paused = false
    private var hiddenByContext = false
    private var hideOnLandscape = true
    private var hideOnLockScreen = true
    private var activeGlyph = "🤖"
    private var petX = 80
    private var petY = 420
    private var velocityX = 4

    companion object {
        const val CHANNEL_ID = "heropals_overlay_channel"
        const val NOTIF_ID = 7001
        const val ACTION_START = "com.heropals.OVERLAY_START"
        const val ACTION_UPDATE = "com.heropals.OVERLAY_UPDATE"
        const val ACTION_STOP = "com.heropals.OVERLAY_STOP"
        const val ACTION_SET_PAUSED = "com.heropals.OVERLAY_SET_PAUSED"
        const val ACTION_UPDATE_BATTERY = "com.heropals.OVERLAY_UPDATE_BATTERY"
        const val EXTRA_CONFIG = "config_json"
        const val EXTRA_PAUSED = "paused"

        @Volatile
        var excludedPackages: Set<String> = emptySet()

        @Volatile
        var instance: ShimejiOverlayService? = null
    }

    private val screenReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            if (!hideOnLockScreen) return
            when (intent?.action) {
                Intent.ACTION_SCREEN_OFF -> setHiddenByContext(true)
                Intent.ACTION_USER_PRESENT -> setHiddenByContext(false)
            }
        }
    }

    private val stepRunnable = object : Runnable {
        override fun run() {
            if (!paused && !hiddenByContext) {
                stepPetPhysics()
            }
            handler.postDelayed(this, 33L)
        }
    }

    override fun onCreate() {
        super.onCreate()
        instance = this
        windowManager = getSystemService(Context.WINDOW_SERVICE) as WindowManager
        batteryOverlay = StatusBarBatteryOverlay(this, windowManager)
        createNotificationChannel()
        ContextCompat.registerReceiver(
            this,
            screenReceiver,
            IntentFilter().apply {
                addAction(Intent.ACTION_SCREEN_OFF)
                addAction(Intent.ACTION_USER_PRESENT)
            },
            ContextCompat.RECEIVER_NOT_EXPORTED
        )
        startForeground(NOTIF_ID, buildNotification())
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_STOP -> {
                stopSelf()
                return START_NOT_STICKY
            }
            ACTION_SET_PAUSED -> {
                paused = intent.getBooleanExtra(EXTRA_PAUSED, !paused)
                updateNotification()
            }
            ACTION_UPDATE_BATTERY -> {
                intent.getStringExtra(EXTRA_CONFIG)?.let { batteryOverlay?.updateFromJson(it) }
            }
            ACTION_START, ACTION_UPDATE -> {
                intent.getStringExtra(EXTRA_CONFIG)?.let { applyConfig(it) }
                if (Settings.canDrawOverlays(this)) {
                    ensurePetViewAttached()
                    handler.removeCallbacks(stepRunnable)
                    handler.post(stepRunnable)
                }
            }
        }
        return START_STICKY
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        if (hideOnLandscape) {
            val isLandscape = newConfig.orientation == Configuration.ORIENTATION_LANDSCAPE
            setHiddenByContext(isLandscape)
        }
    }

    fun onForegroundPackageChanged(packageName: String) {
        if (packageName == this.packageName) return
        val shouldHide = excludedPackages.contains(packageName)
        setHiddenByContext(shouldHide)
    }

    private fun setHiddenByContext(hidden: Boolean) {
        hiddenByContext = hidden
        handler.post {
            petView?.visibility = if (hidden) View.GONE else View.VISIBLE
            batteryOverlay?.setVisible(!hidden)
        }
    }

    private fun applyConfig(configJson: String) {
        try {
            val json = JSONObject(configJson)
            json.optJSONObject("settings")?.let { s ->
                hideOnLandscape = s.optBoolean("hideOnLandscapeVideo", true)
                hideOnLockScreen = s.optBoolean("hideOnLockScreen", true)
                paused = s.optBoolean("frozen", false)
            }
            val slots = json.optJSONArray("activeSlots")
            if (slots != null && slots.length() > 0) {
                val id = slots.getJSONObject(0).optString("characterId")
                activeGlyph = when (id) {
                    "web-slinger" -> "🕷️"
                    "thunder-god" -> "⚡"
                    "dark-knight" -> "🦇"
                    "solar-kryptonian" -> "☀️"
                    "speedster" -> "💨"
                    "clawed-mutant" -> "🐾"
                    "telekinetic-hero" -> "🔮"
                    "magnetic-master" -> "🧲"
                    "shiba-scout" -> "🐕"
                    "neko-ninja" -> "🐱"
                    else -> "🤖"
                }
            }
            (petView as? TextView)?.text = activeGlyph
        } catch (_: Exception) {
            // Keep existing config
        }
    }

    private fun ensurePetViewAttached() {
        if (petView != null) return
        val sizePx = dp(60)
        val params = WindowManager.LayoutParams(
            sizePx,
            sizePx,
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
            } else {
                @Suppress("DEPRECATION")
                WindowManager.LayoutParams.TYPE_PHONE
            },
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = petX
            y = petY
        }

        val view = TextView(this).apply {
            text = activeGlyph
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 28f)
            gravity = Gravity.CENTER
            background = GradientDrawable().apply {
                shape = GradientDrawable.OVAL
                setColor(Color.parseColor("#CC0F172A"))
                setStroke(dp(2), Color.parseColor("#38BDF8"))
            }
        }

        // Only the pet's bounding box receives touch events; empty screen passes straight through
        view.setOnTouchListener(object : View.OnTouchListener {
            private var startX = 0
            private var startY = 0
            private var touchX = 0f
            private var touchY = 0f

            override fun onTouch(v: View?, event: MotionEvent): Boolean {
                when (event.action) {
                    MotionEvent.ACTION_DOWN -> {
                        startX = params.x
                        startY = params.y
                        touchX = event.rawX
                        touchY = event.rawY
                        return true
                    }
                    MotionEvent.ACTION_MOVE -> {
                        params.x = (startX + (event.rawX - touchX)).toInt()
                        params.y = (startY + (event.rawY - touchY)).toInt()
                        petX = params.x
                        petY = params.y
                        windowManager.updateViewLayout(view, params)
                        return true
                    }
                    MotionEvent.ACTION_UP -> {
                        v?.performClick()
                        return true
                    }
                }
                return false
            }
        })

        petView = view
        petParams = params
        windowManager.addView(view, params)
    }

    private fun stepPetPhysics() {
        val view = petView ?: return
        val params = petParams ?: return
        val displayWidth = resources.displayMetrics.widthPixels
        petX += velocityX
        if (petX <= 12) {
            petX = 12
            velocityX = 4
        } else if (petX >= displayWidth - params.width - 12) {
            petX = displayWidth - params.width - 12
            velocityX = -4
        }
        params.x = petX
        params.y = petY
        try {
            windowManager.updateViewLayout(view, params)
        } catch (_: Exception) {
            // View detached
        }
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val ch = NotificationChannel(
                CHANNEL_ID,
                "HeroPals Screen Pets",
                NotificationManager.IMPORTANCE_LOW
            )
            getSystemService(NotificationManager::class.java).createNotificationChannel(ch)
        }
    }

    private fun buildNotification(): Notification {
        val pauseIntent = PendingIntent.getBroadcast(
            this, 1,
            Intent(this, OverlayActionReceiver::class.java).setAction(OverlayActionReceiver.ACTION_PAUSE),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val hideIntent = PendingIntent.getBroadcast(
            this, 2,
            Intent(this, OverlayActionReceiver::class.java).setAction(OverlayActionReceiver.ACTION_HIDE),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val openIntent = PendingIntent.getActivity(
            this, 3,
            Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_menu_compass)
            .setContentTitle(if (paused) "HeroPals Paused" else "HeroPals Active")
            .setContentText("Floating screen pets & emoji battery overlay running")
            .setOngoing(true)
            .setContentIntent(openIntent)
            .addAction(0, if (paused) "Resume" else "Pause", pauseIntent)
            .addAction(0, "Hide", hideIntent)
            .addAction(0, "Settings", openIntent)
            .build()
    }

    private fun updateNotification() {
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        nm.notify(NOTIF_ID, buildNotification())
    }

    private fun dp(value: Int): Int =
        TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP,
            value.toFloat(),
            resources.displayMetrics
        ).toInt()

    override fun onDestroy() {
        instance = null
        handler.removeCallbacks(stepRunnable)
        try { unregisterReceiver(screenReceiver) } catch (_: Exception) {}
        petView?.let { try { windowManager.removeView(it) } catch (_: Exception) {} }
        batteryOverlay?.remove()
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null
}
