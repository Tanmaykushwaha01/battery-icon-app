param(
    [ValidateSet("debug", "release")]
    [string]$Variant = "debug"
)

$ErrorActionPreference = "Stop"
Write-Host "=== HeroPals One-Shot Android APK Builder ===" -ForegroundColor Cyan

# 1. Install JDK 17 if missing
if (-not (Get-Command javac -ErrorAction SilentlyContinue)) {
    Write-Host "Installing Eclipse Temurin JDK 17 via winget..." -ForegroundColor Yellow
    winget install --id EclipseAdoptium.Temurin.17.JDK --accept-package-agreements --accept-source-agreements
}

# 2. Locate JDK & set JAVA_HOME
$jdkDir = Get-ChildItem "C:\Program Files\Eclipse Adoptium" -Directory -ErrorAction SilentlyContinue |
    Where-Object { $_.Name -like "jdk-17*" } |
    Select-Object -First 1
if ($jdkDir) {
    $env:JAVA_HOME = $jdkDir.FullName
    $env:PATH = "$($env:JAVA_HOME)\bin;$env:PATH"
}
Write-Host "JAVA_HOME=$env:JAVA_HOME"

# 3. Install Android Studio / SDK Command-Line Tools if ANDROID_HOME missing
if (-not $env:ANDROID_HOME) {
    $defaultSdk = "$env:LOCALAPPDATA\Android\Sdk"
    if (Test-Path $defaultSdk) {
        $env:ANDROID_HOME = $defaultSdk
    } else {
        Write-Host "Android SDK not found. Installing Google.AndroidStudio via winget..." -ForegroundColor Yellow
        winget install --id Google.AndroidStudio --accept-package-agreements --accept-source-agreements
        $env:ANDROID_HOME = $defaultSdk
    }
}
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
Write-Host "ANDROID_HOME=$env:ANDROID_HOME"

# 4. Install SDK 35, build-tools 35.0.0, NDK 26.1.10909125, CMake 3.22.1 if sdkmanager present
$sdkManager = Get-ChildItem "$env:ANDROID_HOME\cmdline-tools" -Recurse -Filter "sdkmanager.bat" -ErrorAction SilentlyContinue |
    Select-Object -First 1
if ($sdkManager) {
    Write-Host "Installing Android SDK 35, NDK 26.1, and CMake 3.22.1..." -ForegroundColor Yellow
    & $sdkManager.FullName "platforms;android-35" "build-tools;35.0.0" "ndk;26.1.10909125" "cmake;3.22.1"
} else {
    Write-Warning "sdkmanager.bat not found yet. Open Android Studio once to finish downloading SDK 35, NDK 26.1.10909125, and CMake 3.22.1, then re-run this script."
    exit 1
}

# 5. Install Node dependencies
Write-Host "Installing npm packages..." -ForegroundColor Yellow
npm install --legacy-peer-deps

# 6. Build APK using Gradle
if (-not (Get-Command gradle -ErrorAction SilentlyContinue)) {
    Write-Host "Installing Gradle via winget..." -ForegroundColor Yellow
    winget install --id Gradle.Gradle --accept-package-agreements --accept-source-agreements
}

Push-Location "$PSScriptRoot\..\android"
try {
    $task = if ($Variant -eq "release") { "assembleRelease" } else { "assembleDebug" }
    Write-Host "Building $task..." -ForegroundColor Cyan
    gradle $task --no-daemon --stacktrace
} finally {
    Pop-Location
}

$apk = Get-ChildItem "$PSScriptRoot\..\android\app\build\outputs\apk\$Variant" -Filter "*.apk" -ErrorAction SilentlyContinue |
    Select-Object -First 1
if ($apk) {
    Write-Host "`nSUCCESS! Ready-to-install APK:" -ForegroundColor Green
    Write-Host $apk.FullName -ForegroundColor Green
    Write-Host "Copy it to your Android phone and tap to install (or run: adb install -r `"$($apk.FullName)`")"
} else {
    Write-Warning "Build finished, check android/app/build/outputs/apk/ for generated APK."
}
