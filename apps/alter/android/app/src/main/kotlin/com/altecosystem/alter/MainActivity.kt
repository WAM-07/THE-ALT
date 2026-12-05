package com.altecosystem.alter

import android.app.NotificationChannel
import android.app.NotificationManager
import android.os.Build
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.provider.Settings
import androidx.core.content.FileProvider
import io.flutter.embedding.android.FlutterFragmentActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel
import java.io.File

// FlutterFragmentActivity: required by local_auth (biometric unlock).
class MainActivity : FlutterFragmentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        createNotificationChannels()
    }

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        // The in-app updater (AltUpdater in alt_account): Dart downloads and checks the APK, this hands it to Android.
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "alt/updates").setMethodCallHandler { call, result ->
            if (call.method != "install") {
                result.notImplemented()
                return@setMethodCallHandler
            }
            val path = call.argument<String>("path")
            if (path == null) result.error("NO_FILE", "No update file.", null) else result.success(installUpdate(File(path)))
        }
    }

    /**
     * Opens Android's installer for a downloaded update. Android asks the person, and installs it only if it is signed
     * with this app's key. The first time, the person allows this app to install updates ("permission"), then taps
     * Install again.
     */
    private fun installUpdate(file: File): String {
        if (!file.exists()) return "missing"
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !packageManager.canRequestPackageInstalls()) {
            startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:$packageName")))
            return "permission"
        }
        val uri = FileProvider.getUriForFile(this, "$packageName.updates", file)
        startActivity(Intent(Intent.ACTION_VIEW).apply {
            setDataAndType(uri, "application/vnd.android.package-archive")
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
        })
        return "started"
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

/** Lets Android's installer read a downloaded update from the app's cache (res/xml/alt_update_paths.xml). */
class UpdateFileProvider : FileProvider()
