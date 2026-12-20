package com.heropals.overlay

import android.accessibilityservice.AccessibilityService
import android.view.accessibility.AccessibilityEvent

/**
 * Optional Accessibility Service used strictly to observe foreground package changes
 * so floating Shimeji pets auto-hide over banking or user-excluded sensitive apps.
 * Never reads window text (`canRetrieveWindowContent="false"`).
 */
class AppExclusionAccessibilityService : AccessibilityService() {

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        if (event?.eventType != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) return
        val pkg = event.packageName?.toString() ?: return
        ShimejiOverlayService.instance?.onForegroundPackageChanged(pkg)
    }

    override fun onInterrupt() {
        // No-op
    }
}
