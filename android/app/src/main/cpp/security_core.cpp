#include <jni.h>
#include <android/log.h>
#include <sys/stat.h>
#include <sys/ptrace.h>
#include <sys/socket.h>
#include <arpa/inet.h>
#include <unistd.h>
#include <fcntl.h>
#include <cstring>
#include <cstdio>
#include <cstdlib>
#include <cstdint>
#include <string>
#include <vector>

#define LOG_TAG "HeroPalsSec"

namespace {

// Obfuscated split-byte array representing expected release APK cert SHA-256 (XOR 0x5A).
// Replace with real release keystore SHA-256 bytes XORed with 0x5A at build time.
constexpr uint8_t kXorMask = 0x5A;
constexpr uint8_t kExpectedCertDigestMasked[32] = {
    0x5A, 0x5A, 0x5A, 0x5A, 0x5A, 0x5A, 0x5A, 0x5A,
    0x5A, 0x5A, 0x5A, 0x5A, 0x5A, 0x5A, 0x5A, 0x5A,
    0x5A, 0x5A, 0x5A, 0x5A, 0x5A, 0x5A, 0x5A, 0x5A,
    0x5A, 0x5A, 0x5A, 0x5A, 0x5A, 0x5A, 0x5A, 0x5A
};

bool fileExistsSyscall(const char* path) {
    struct stat st{};
    return (stat(path, &st) == 0) || (access(path, F_OK) == 0);
}

bool readFileContains(const char* path, const std::vector<const char*>& needles) {
    FILE* f = fopen(path, "r");
    if (!f) return false;
    char line[512];
    bool found = false;
    while (fgets(line, sizeof(line), f)) {
        for (const char* n : needles) {
            if (strstr(line, n) != nullptr) {
                found = true;
                break;
            }
        }
        if (found) break;
    }
    fclose(f);
    return found;
}

bool detectRootArtifacts() {
    static const char* kPaths[] = {
        "/system/bin/su",
        "/system/xbin/su",
        "/sbin/su",
        "/system/sd/xbin/su",
        "/system/bin/.ext/.su",
        "/data/local/su",
        "/data/local/bin/su",
        "/data/local/xbin/su",
        "/data/adb/magisk",
        "/data/adb/ksu",
        "/data/adb/ap",
        "/sbin/.magisk",
        "/system/app/Superuser.apk",
    };
    for (const char* p : kPaths) {
        if (fileExistsSyscall(p)) return true;
    }
    return readFileContains("/proc/self/mounts", {"magisk", "ksu", "apatch", "zygisk"});
}

bool detectTracerPid() {
    FILE* f = fopen("/proc/self/status", "r");
    if (!f) return false;
    char line[256];
    int tracerPid = 0;
    while (fgets(line, sizeof(line), f)) {
        if (strncmp(line, "TracerPid:", 10) == 0) {
            tracerPid = atoi(line + 10);
            break;
        }
    }
    fclose(f);
    return tracerPid != 0;
}

bool detectFridaLocalPort() {
    int sock = socket(AF_INET, SOCK_STREAM, 0);
    if (sock < 0) return false;

    struct timeval tv{};
    tv.tv_sec = 0;
    tv.tv_usec = 80000;
    setsockopt(sock, SOL_SOCKET, SO_RCVTIMEO, &tv, sizeof(tv));
    setsockopt(sock, SOL_SOCKET, SO_SNDTIMEO, &tv, sizeof(tv));

    struct sockaddr_in addr{};
    addr.sin_family = AF_INET;
    addr.sin_port = htons(27042); // Default Frida server port
    inet_pton(AF_INET, "127.0.0.1", &addr.sin_addr);

    bool open = (connect(sock, reinterpret_cast<struct sockaddr*>(&addr), sizeof(addr)) == 0);
    close(sock);
    return open;
}

bool detectHookFrameworks() {
    const bool mapsHit = readFileContains(
        "/proc/self/maps",
        {"frida", "gadget", "linjector", "xposed", "lsposed", "edxposed", "substrate", "libhook"}
    );
    if (mapsHit) return true;
    return detectFridaLocalPort();
}

bool detectInlineHookPrologue(const void* fnAddr) {
    if (!fnAddr) return false;
    const auto* bytes = reinterpret_cast<const uint8_t*>(fnAddr);
#if defined(__aarch64__)
    // Common Frida/Dobby ARM64 trampoline: LDR X16, #8 (0x58000050) + BR X16 (0xD61F0200)
    uint32_t insn0 = 0, insn1 = 0;
    memcpy(&insn0, bytes, sizeof(insn0));
    memcpy(&insn1, bytes + 4, sizeof(insn1));
    if (insn0 == 0x58000050 && insn1 == 0xD61F0200) {
        return true;
    }
#endif
    (void)bytes;
    return false;
}

bool constantTimeEquals(const uint8_t* a, const uint8_t* b, size_t len) {
    uint8_t diff = 0;
    for (size_t i = 0; i < len; ++i) {
        diff |= static_cast<uint8_t>(a[i] ^ b[i]);
    }
    return diff == 0;
}

} // namespace

extern "C" {

JNIEXPORT jboolean JNICALL
Java_com_heropals_security_SecurityCoreModule_nativeDetectRoot(JNIEnv*, jobject) {
    return detectRootArtifacts() ? JNI_TRUE : JNI_FALSE;
}

JNIEXPORT jboolean JNICALL
Java_com_heropals_security_SecurityCoreModule_nativeDetectDebugger(JNIEnv*, jobject, jboolean allowDev) {
    if (detectTracerPid()) return JNI_TRUE;
    if (!allowDev) {
        if (ptrace(PTRACE_TRACEME, 0, 1, 0) < 0) {
            return JNI_TRUE;
        }
    }
    return JNI_FALSE;
}

JNIEXPORT jboolean JNICALL
Java_com_heropals_security_SecurityCoreModule_nativeDetectHooks(JNIEnv*, jobject) {
    if (detectHookFrameworks()) return JNI_TRUE;
    if (detectInlineHookPrologue(reinterpret_cast<const void*>(&stat))) return JNI_TRUE;
    if (detectInlineHookPrologue(reinterpret_cast<const void*>(&access))) return JNI_TRUE;
    return JNI_FALSE;
}

JNIEXPORT jboolean JNICALL
Java_com_heropals_security_SecurityCoreModule_nativeVerifyCertDigest(
    JNIEnv* env,
    jobject,
    jbyteArray certSha256,
    jboolean allowDev
) {
    if (allowDev) return JNI_TRUE;
    if (!certSha256 || env->GetArrayLength(certSha256) != 32) return JNI_FALSE;

    uint8_t actual[32]{};
    env->GetByteArrayRegion(certSha256, 0, 32, reinterpret_cast<jbyte*>(actual));

    uint8_t expected[32]{};
    for (size_t i = 0; i < 32; ++i) {
        expected[i] = static_cast<uint8_t>(kExpectedCertDigestMasked[i] ^ kXorMask);
    }

    return constantTimeEquals(actual, expected, 32) ? JNI_TRUE : JNI_FALSE;
}

JNIEXPORT jboolean JNICALL
Java_com_heropals_security_SecurityCoreModule_nativeIsSelinuxEnforcing(JNIEnv*, jobject) {
    FILE* f = fopen("/sys/fs/selinux/enforce", "r");
    if (!f) return JNI_TRUE; // Restricted SELinux often blocks read from untrusted_app
    int ch = fgetc(f);
    fclose(f);
    return (ch == '1') ? JNI_TRUE : JNI_FALSE;
}

} // extern "C"
