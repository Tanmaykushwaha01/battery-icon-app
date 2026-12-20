package com.heropals.security

import android.content.pm.PackageManager
import android.os.Build
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.google.android.play.core.integrity.IntegrityManagerFactory
import com.google.android.play.core.integrity.IntegrityTokenRequest
import com.heropals.BuildConfig
import okhttp3.CertificatePinner
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.security.KeyPairGenerator
import java.security.KeyStore
import java.security.MessageDigest
import java.security.Signature
import java.security.spec.ECGenParameterSpec
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec

class SecurityCoreModule(private val ctx: ReactApplicationContext) :
    ReactContextBaseJavaModule(ctx) {

    override fun getName(): String = "SecurityCoreModule"

    companion object {
        init {
            System.loadLibrary("heropals_security")
        }
        private const val KEYSTORE_PROVIDER = "AndroidKeyStore"
        private const val ATTEST_KEY_ALIAS = "com.heropals.attest.ecdsa.v1"
        private val TRUSTED_INSTALLERS = setOf(
            "com.android.vending",
            "com.google.android.feedback"
        )
    }

    private external fun nativeDetectRoot(): Boolean
    private external fun nativeDetectDebugger(allowDev: Boolean): Boolean
    private external fun nativeDetectHooks(): Boolean
    private external fun nativeVerifyCertDigest(certSha256: ByteArray, allowDev: Boolean): Boolean
    private external fun nativeIsSelinuxEnforcing(): Boolean

    @ReactMethod
    fun runIntegrityChecks(allowDevBypass: Boolean, promise: Promise) {
        try {
            val effectiveDev = allowDevBypass && BuildConfig.ALLOW_DEV_INTEGRITY_BYPASS
            val signals = JSONArray()
            val now = System.currentTimeMillis()

            val rooted = nativeDetectRoot()
            val debugger = nativeDetectDebugger(effectiveDev)
            val hooks = nativeDetectHooks()
            val selinux = nativeIsSelinuxEnforcing()
            val certBytes = getSigningCertSha256Bytes()
            val sigValid = certBytes != null && nativeVerifyCertDigest(certBytes, effectiveDev)
            val installerTrusted = isInstalledFromTrustedStore(effectiveDev)
            val cloned = detectClonedEnvironment()
            val emulator = detectEmulator()
            val testKeys = Build.TAGS?.contains("test-keys") == true

            fun addSignal(code: String, severity: String, source: String, detail: String) {
                signals.put(
                    JSONObject()
                        .put("code", code)
                        .put("severity", severity)
                        .put("source", source)
                        .put("detail", detail)
                        .put("timestamp", now)
                )
            }

            if (rooted) addSignal("ROOT_BINARY_FOUND", "HIGH", "NATIVE_CPP", "su/Magisk/KernelSU artifact detected")
            if (debugger) addSignal("DEBUGGER_ATTACHED", "CRITICAL", "NATIVE_CPP", "TracerPid or ptrace denied")
            if (hooks) addSignal("FRIDA_ARTIFACT_DETECTED", "CRITICAL", "NATIVE_CPP", "Frida/Xposed/inline hook detected")
            if (!selinux) addSignal("SELINUX_PERMISSIVE", "HIGH", "NATIVE_CPP", "SELinux enforce != 1")
            if (!sigValid) addSignal("SIGNATURE_MISMATCH", "CRITICAL", "NATIVE_CPP", "APK cert SHA-256 mismatch")
            if (!installerTrusted) addSignal("UNTRUSTED_INSTALLER", "MEDIUM", "KOTLIN", "Installer outside Play Store")
            if (cloned) addSignal("CLONED_APP_ENVIRONMENT", "HIGH", "KOTLIN", "Virtual-space / dual app path detected")
            if (emulator && !effectiveDev) addSignal("EMULATOR_DETECTED", "MEDIUM", "KOTLIN", "Emulator hardware fingerprint")
            if (testKeys) addSignal("TEST_KEYS_BUILD", "MEDIUM", "KOTLIN", "OS signed with test-keys")

            val report = JSONObject()
                .put("platform", "android")
                .put("isRootedOrJailbroken", rooted)
                .put("isDebuggerAttached", debugger)
                .put("isHookFrameworkDetected", hooks)
                .put("isSignatureValid", sigValid)
                .put("isInstallerTrusted", installerTrusted)
                .put("isClonedEnvironment", cloned)
                .put("isEmulator", emulator && !effectiveDev)
                .put("selinuxEnforcing", selinux)
                .put("expectedSignatureMatched", sigValid)
                .put("signals", signals)
                .put("checkedAt", now)

            promise.resolve(report.toString())
        } catch (e: Exception) {
            promise.reject("INTEGRITY_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun getOrCreateHardwareKey(alias: String, promise: Promise) {
        try {
            val ks = KeyStore.getInstance(KEYSTORE_PROVIDER).apply { load(null) }
            if (!ks.containsAlias(alias)) {
                val gen = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KEYSTORE_PROVIDER)
                val spec = KeyGenParameterSpec.Builder(
                    alias,
                    KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
                )
                    .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                    .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                    .setKeySize(256)
                    .setIsStrongBoxBacked(Build.VERSION.SDK_INT >= Build.VERSION_CODES.P)
                    .build()
                try {
                    gen.init(spec)
                } catch (_: Exception) {
                    // Fallback to TEE-backed Keystore if StrongBox hardware absent
                    val teeSpec = KeyGenParameterSpec.Builder(
                        alias,
                        KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
                    )
                        .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                        .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                        .setKeySize(256)
                        .build()
                    gen.init(teeSpec)
                }
                gen.generateKey()
            }
            val secretKey = ks.getKey(alias, null) as SecretKey
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.ENCRYPT_MODE, secretKey)
            val sealed = cipher.doFinal("heropals-mmkv-seed-v1".toByteArray(Charsets.UTF_8))
            val digest = MessageDigest.getInstance("SHA-256").digest(sealed + cipher.iv)
            promise.resolve(digest.joinToString("") { "%02x".format(it) })
        } catch (e: Exception) {
            promise.reject("KEYSTORE_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun getDeviceKeyThumbprint(promise: Promise) {
        try {
            ensureAttestKeyPair()
            val ks = KeyStore.getInstance(KEYSTORE_PROVIDER).apply { load(null) }
            val cert = ks.getCertificate(ATTEST_KEY_ALIAS)
            val hash = MessageDigest.getInstance("SHA-256").digest(cert.publicKey.encoded)
            promise.resolve(hash.joinToString("") { "%02x".format(it) })
        } catch (e: Exception) {
            promise.reject("KEY_THUMBPRINT_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun requestDeviceAttestation(nonce: String, @Suppress("UNUSED_PARAMETER") isInitial: Boolean, promise: Promise) {
        try {
            val manager = IntegrityManagerFactory.create(ctx)
            val req = IntegrityTokenRequest.builder()
                .setNonce(nonce)
                .build()
            manager.requestIntegrityToken(req)
                .addOnSuccessListener { response ->
                    val json = JSONObject()
                        .put("platform", "android")
                        .put("nonce", nonce)
                        .put("token", response.token())
                        .put("appVersion", BuildConfig.VERSION_NAME)
                        .put("packageOrBundleId", ctx.packageName)
                    promise.resolve(json.toString())
                }
                .addOnFailureListener { err ->
                    promise.reject("PLAY_INTEGRITY_FAILED", err.message, err)
                }
        } catch (e: Exception) {
            promise.reject("PLAY_INTEGRITY_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun signWithHardwareKey(payloadBase64: String, promise: Promise) {
        try {
            ensureAttestKeyPair()
            val ks = KeyStore.getInstance(KEYSTORE_PROVIDER).apply { load(null) }
            val entry = ks.getEntry(ATTEST_KEY_ALIAS, null) as KeyStore.PrivateKeyEntry
            val data = Base64.decode(payloadBase64, Base64.DEFAULT)
            val sig = Signature.getInstance("SHA256withECDSA").apply {
                initSign(entry.privateKey)
                update(data)
            }.sign()
            promise.resolve(Base64.encodeToString(sig, Base64.NO_WRAP))
        } catch (e: Exception) {
            promise.reject("SIGN_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun decryptAssetInMemory(
        ciphertextBase64: String,
        wrappedKeyBase64: String,
        ivBase64: String,
        tagBase64: String,
        promise: Promise
    ) {
        try {
            // In production, unwrap `wrappedKeyBase64` using hardware-bound RSA-OAEP/ECDH private key
            val rawKey = Base64.decode(wrappedKeyBase64, Base64.DEFAULT)
            val iv = Base64.decode(ivBase64, Base64.DEFAULT)
            val ciphertext = Base64.decode(ciphertextBase64, Base64.DEFAULT)
            val tag = Base64.decode(tagBase64, Base64.DEFAULT)
            val combined = ciphertext + tag

            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.DECRYPT_MODE, SecretKeySpec(rawKey, "AES"), GCMParameterSpec(128, iv))
            val plaintext = cipher.doFinal(combined)
            rawKey.fill(0) // Zeroize ephemeral key bytes promptly
            promise.resolve(String(plaintext, Charsets.UTF_8))
        } catch (e: Exception) {
            promise.reject("DECRYPT_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun getAppSignatureDigest(promise: Promise) {
        val bytes = getSigningCertSha256Bytes()
        if (bytes == null) {
            promise.reject("SIG_ERROR", "Unable to read signing certificate")
            return
        }
        promise.resolve(bytes.joinToString("") { "%02x".format(it) })
    }

    @ReactMethod
    fun pinnedFetch(
        url: String,
        method: String,
        headersJson: String,
        body: String?,
        pinsJson: String,
        promise: Promise
    ) {
        Thread {
            try {
                val pinsArr = JSONArray(pinsJson)
                val pinnerBuilder = CertificatePinner.Builder()
                val host = java.net.URI(url).host
                for (i in 0 until pinsArr.length()) {
                    pinnerBuilder.add(host, pinsArr.getString(i))
                }
                val client = OkHttpClient.Builder()
                    .certificatePinner(pinnerBuilder.build())
                    .build()

                val reqBuilder = Request.Builder().url(url)
                val headersObj = JSONObject(headersJson)
                val keys = headersObj.keys()
                while (keys.hasNext()) {
                    val k = keys.next()
                    reqBuilder.addHeader(k, headersObj.getString(k))
                }
                val mediaType = "application/json; charset=utf-8".toMediaType()
                when (method.uppercase()) {
                    "POST" -> reqBuilder.post((body ?: "").toRequestBody(mediaType))
                    "PUT" -> reqBuilder.put((body ?: "").toRequestBody(mediaType))
                    "DELETE" -> reqBuilder.delete(body?.toRequestBody(mediaType))
                    else -> reqBuilder.get()
                }
                client.newCall(reqBuilder.build()).execute().use { res ->
                    val out = JSONObject()
                        .put("status", res.code)
                        .put("body", res.body?.string() ?: "")
                    promise.resolve(out.toString())
                }
            } catch (e: Exception) {
                promise.reject("TLS_PIN_OR_NET_ERROR", e.message, e)
            }
        }.start()
    }

    private fun ensureAttestKeyPair() {
        val ks = KeyStore.getInstance(KEYSTORE_PROVIDER).apply { load(null) }
        if (ks.containsAlias(ATTEST_KEY_ALIAS)) return
        val kpg = KeyPairGenerator.getInstance(KeyProperties.KEY_ALGORITHM_EC, KEYSTORE_PROVIDER)
        val spec = KeyGenParameterSpec.Builder(
            ATTEST_KEY_ALIAS,
            KeyProperties.PURPOSE_SIGN or KeyProperties.PURPOSE_VERIFY
        )
            .setAlgorithmParameterSpec(ECGenParameterSpec("secp256r1"))
            .setDigests(KeyProperties.DIGEST_SHA256)
            .build()
        kpg.initialize(spec)
        kpg.generateKeyPair()
    }

    @Suppress("DEPRECATION")
    private fun getSigningCertSha256Bytes(): ByteArray? {
        return try {
            val pm = ctx.packageManager
            val info = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                pm.getPackageInfo(ctx.packageName, PackageManager.GET_SIGNING_CERTIFICATES)
            } else {
                pm.getPackageInfo(ctx.packageName, PackageManager.GET_SIGNATURES)
            }
            val sig = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                info.signingInfo?.apkContentsSigners?.firstOrNull()
            } else {
                info.signatures?.firstOrNull()
            } ?: return null
            MessageDigest.getInstance("SHA-256").digest(sig.toByteArray())
        } catch (_: Exception) {
            null
        }
    }

    private fun isInstalledFromTrustedStore(allowDev: Boolean): Boolean {
        if (allowDev) return true
        return try {
            val installer = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                ctx.packageManager.getInstallSourceInfo(ctx.packageName).installingPackageName
            } else {
                @Suppress("DEPRECATION")
                ctx.packageManager.getInstallerPackageName(ctx.packageName)
            }
            installer != null && TRUSTED_INSTALLERS.contains(installer)
        } catch (_: Exception) {
            false
        }
    }

    private fun detectClonedEnvironment(): Boolean {
        val path = ctx.filesDir.absolutePath.lowercase()
        val suspicious = listOf("parallel", "dualspace", "virtual", "clone", "lbe", "sand")
        return suspicious.any { path.contains(it) } || path.count { it == '/' } > 6
    }

    private fun detectEmulator(): Boolean {
        return (Build.FINGERPRINT.startsWith("generic")
            || Build.FINGERPRINT.lowercase().contains("vbox")
            || Build.MODEL.contains("Emulator")
            || Build.MODEL.contains("Android SDK built for")
            || Build.HARDWARE.contains("goldfish")
            || Build.HARDWARE.contains("ranchu")
            || Build.PRODUCT.contains("sdk_gphone"))
    }
}
