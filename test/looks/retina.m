// Gives a Mac without a screen a Retina one, 1920 x 1080 points at twice the pixels, for as long as this runs. Uses private macOS classes.
#import <AppKit/AppKit.h>
@interface CGVirtualDisplayMode : NSObject
- (instancetype)initWithWidth:(NSUInteger)w height:(NSUInteger)h refreshRate:(double)r;
@end
@interface CGVirtualDisplaySettings : NSObject
@property(retain) NSArray *modes; @property unsigned int hiDPI;
@end
@interface CGVirtualDisplayDescriptor : NSObject
@property(retain) dispatch_queue_t queue; @property(retain) NSString *name; @property unsigned int maxPixelsWide, maxPixelsHigh, productID, vendorID, serialNum; @property CGSize sizeInMillimeters;
@end
@interface CGVirtualDisplay : NSObject
@property(readonly) unsigned int displayID;
- (instancetype)initWithDescriptor:(CGVirtualDisplayDescriptor *)d; - (BOOL)applySettings:(CGVirtualDisplaySettings *)s;
@end
int main(void) { @autoreleasepool {
  CGVirtualDisplayDescriptor *d = [NSClassFromString(@"CGVirtualDisplayDescriptor") new]; d.queue = dispatch_get_main_queue(); d.name = @"Test"; d.maxPixelsWide = 3840; d.maxPixelsHigh = 2160; d.sizeInMillimeters = CGSizeMake(600, 340); d.productID = 0x1234; d.vendorID = 0x3456; d.serialNum = 1;
  CGVirtualDisplay *v = [[NSClassFromString(@"CGVirtualDisplay") alloc] initWithDescriptor:d]; CGVirtualDisplaySettings *s = [NSClassFromString(@"CGVirtualDisplaySettings") new]; Class M = NSClassFromString(@"CGVirtualDisplayMode"); s.hiDPI = 1;
  s.modes = @[[[M alloc] initWithWidth:3840 height:2160 refreshRate:60], [[M alloc] initWithWidth:1920 height:1080 refreshRate:60]]; BOOL ok = [v applySettings:s]; printf("made %d, screen %u\n", ok, v.displayID); if (!v.displayID) return 1; sleep(3);
  NSArray *all = CFBridgingRelease(CGDisplayCopyAllDisplayModes(v.displayID, (__bridge CFDictionaryRef)@{(__bridge id)kCGDisplayShowDuplicateLowResolutionModes: @YES})); CGDisplayModeRef best = NULL;
  for (id m in all) { CGDisplayModeRef k = (__bridge CGDisplayModeRef)m; printf("  %zu x %zu, %zu pixels wide\n", CGDisplayModeGetWidth(k), CGDisplayModeGetHeight(k), CGDisplayModeGetPixelWidth(k)); if (CGDisplayModeGetWidth(k) == 1920 && CGDisplayModeGetPixelWidth(k) == 3840) best = k; }
  CGDirectDisplayID was = CGMainDisplayID(); CGDisplayConfigRef c; CGBeginDisplayConfiguration(&c); if (best) CGConfigureDisplayWithDisplayMode(c, v.displayID, best, NULL); CGConfigureDisplayOrigin(c, v.displayID, 0, 0); if (was != v.displayID) CGConfigureDisplayOrigin(c, was, 1920, 0);
  CGError e = CGCompleteDisplayConfiguration(c, kCGConfigureForSession); printf("%s, error %d, main screen %u\n", best ? "Retina" : "no Retina mode", e, CGMainDisplayID()); fflush(stdout); [[NSRunLoop mainRunLoop] run];
} }
