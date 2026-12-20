#import <React/RCTBridgeModule.h>

@interface RCT_EXTERN_MODULE(SecurityCoreModule, NSObject)

RCT_EXTERN_METHOD(runIntegrityChecks:(BOOL)allowDevBypass
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)

RCT_EXTERN_METHOD(getOrCreateHardwareKey:(NSString *)alias
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)

RCT_EXTERN_METHOD(requestDeviceAttestation:(NSString *)nonce
                  isInitialAttestation:(BOOL)isInitialAttestation
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)

RCT_EXTERN_METHOD(decryptAssetInMemory:(NSString *)ciphertextBase64
                  wrappedKeyBase64:(NSString *)wrappedKeyBase64
                  ivBase64:(NSString *)ivBase64
                  tagBase64:(NSString *)tagBase64
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)

@end
