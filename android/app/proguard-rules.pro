# HeroPals Release Hardening Rules (R8 / ProGuard)

# Strip verbose/debug/info logs from release bytecode
-assumenosideeffects class android.util.Log {
    public static int v(...);
    public static int d(...);
    public static int i(...);
}

# Aggressively obfuscate & repackage internal classes
-repackageclasses 'o'
-allowaccessmodification
-optimizationpasses 5

# Preserve React Native TurboModule & JNI entrypoints
-keep class com.heropals.security.SecurityCoreModule { *; }
-keep class com.heropals.overlay.OverlayBridgeModule { *; }
-keep class com.heropals.battery.BatteryTelemetryModule { *; }
-keep class com.heropals.overlay.ShimejiOverlayService { *; }
-keep class com.heropals.overlay.AppExclusionAccessibilityService { *; }
-keep class com.heropals.overlay.OverlayActionReceiver { *; }
-keepclasseswithmembernames class * {
    native <methods>;
}

# Play Integrity API models
-keep class com.google.android.play.core.integrity.** { *; }

# Keep source line numbers mapped only in uploaded symbolication file
-renamesourcefileattribute SourceFile
-keepattributes SourceFile,LineNumberTable
