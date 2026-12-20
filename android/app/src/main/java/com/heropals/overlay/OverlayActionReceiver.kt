package com.heropals.overlay

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class OverlayActionReceiver : BroadcastReceiver() {
    companion object {
        const val ACTION_PAUSE = "com.heropals.ACTION_PAUSE"
        const val ACTION_HIDE = "com.heropals.ACTION_HIDE"
    }

    override fun onReceive(context: Context, intent: Intent) {
        when (intent.action) {
            ACTION_PAUSE -> {
                val svc = Intent(context, ShimejiOverlayService::class.java)
                    .setAction(ShimejiOverlayService.ACTION_SET_PAUSED)
                context.startService(svc)
            }
            ACTION_HIDE -> {
                val svc = Intent(context, ShimejiOverlayService::class.java)
                    .setAction(ShimejiOverlayService.ACTION_STOP)
                context.startService(svc)
            }
        }
    }
}
