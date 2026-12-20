#import <Foundation/Foundation.h>
#import <sys/types.h>
#import <sys/sysctl.h>
#import <dlfcn.h>
#import <mach-o/dyld.h>
#import <stdint.h>

#ifndef PT_DENY_ATTACH
#define PT_DENY_ATTACH 31
#endif

typedef int (*ptrace_ptr_t)(int _request, pid_t _pid, caddr_t _addr, int _data);

@interface HPAntiDebug : NSObject
+ (BOOL)isDebuggerAttached;
+ (void)denyDebuggerAttach;
+ (BOOL)detectSuspiciousDyldImages;
+ (BOOL)detectInlineHookOnSymbol:(const char *)symbolName;
@end

@implementation HPAntiDebug

+ (BOOL)isDebuggerAttached {
    int mib[4] = { CTL_KERN, KERN_PROC, KERN_PROC_PID, getpid() };
    struct kinfo_proc info;
    memset(&info, 0, sizeof(info));
    size_t size = sizeof(info);
    if (sysctl(mib, 4, &info, &size, NULL, 0) != 0) {
        return NO;
    }
    return (info.kp_proc.p_flag & P_TRACED) != 0;
}

+ (void)denyDebuggerAttach {
#if !DEBUG
    void *handle = dlopen(0, RTLD_GLOBAL | RTLD_NOW);
    if (!handle) return;
    ptrace_ptr_t ptrace_fn = (ptrace_ptr_t)dlsym(handle, "ptrace");
    if (ptrace_fn) {
        ptrace_fn(PT_DENY_ATTACH, 0, 0, 0);
    }
    dlclose(handle);
#endif
}

+ (BOOL)detectSuspiciousDyldImages {
    const char *needles[] = {
        "MobileSubstrate",
        "Substitute",
        "libhooker",
        "ElleKit",
        "FridaGadget",
        "frida-agent",
        "Cycript",
        "SSLKillSwitch",
        NULL
    };

    uint32_t count = _dyld_image_count();
    for (uint32_t i = 0; i < count; i++) {
        const char *name = _dyld_get_image_name(i);
        if (!name) continue;
        for (int j = 0; needles[j] != NULL; j++) {
            if (strstr(name, needles[j]) != NULL) {
                return YES;
            }
        }
    }
    return NO;
}

+ (BOOL)detectInlineHookOnSymbol:(const char *)symbolName {
#if defined(__arm64__)
    void *addr = dlsym(RTLD_DEFAULT, symbolName);
    if (!addr) return NO;
    const uint32_t *insns = (const uint32_t *)addr;
    // Detect ARM64 LDR X16, #8 + BR X16 trampoline
    if (insns[0] == 0x58000050 && insns[1] == 0xD61F0200) {
        return YES;
    }
#endif
    (void)symbolName;
    return NO;
}

@end
