package com.altecosystem.alter

import android.app.NotificationChannel
import android.app.NotificationManager
import android.os.Build
import android.os.Bundle
import io.flutter.embedding.android.FlutterFragmentActivity

// FlutterFragmentActivity: required by local_auth (biometric unlock).
class MainActivity : FlutterFragmentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        createNotificationChannels()
    }

    /**
     * The channels ALT's pushes use (owner, 2026-12-05). "Messages" pops up and makes a sound, like a messenger;
     * people can change each channel in Android's settings. Creating one that exists changes nothing.
     */
    private fun createNotificationChannels() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val manager = getSystemService(NotificationManager::class.java) ?: return
        manager.createNotificationChannel(NotificationChannel("messages", "Messages", NotificationManager.IMPORTANCE_HIGH).apply {
            description = "New messages in your chats"
        })
        // AI training updates: training finished or failed, a version ready, verified, live.
        manager.createNotificationChannel(NotificationChannel("ai_updates", "AI updates", NotificationManager.IMPORTANCE_DEFAULT).apply {
            description = "When your AI finishes training, is verified or goes live"
        })
    }
}
