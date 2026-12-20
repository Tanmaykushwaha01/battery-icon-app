import Foundation
import AVKit
import UIKit

/**
 * Native iOS equivalent to Android floating overlays:
 * Uses AVPictureInPictureController with a custom sample-buffer display layer
 * rendering the animated chibi pet avatar inside a movable floating PiP window.
 */
public final class PiPPetController: NSObject, AVPictureInPictureControllerDelegate {
  private var pipController: AVPictureInPictureController?
  private var displayLayer: AVSampleBufferDisplayLayer?

  public func start(configJson: String) -> Bool {
    guard AVPictureInPictureController.isPictureInPictureSupported() else {
      return false
    }
    if pipController == nil {
      let layer = AVSampleBufferDisplayLayer()
      layer.frame = CGRect(x: 0, y: 0, width: 140, height: 140)
      self.displayLayer = layer

      let contentSource = AVPictureInPictureController.ContentSource(
        sampleBufferDisplayLayer: layer,
        playbackDelegate: self
      )
      let controller = AVPictureInPictureController(contentSource: contentSource)
      controller.delegate = self
      controller.canStartPictureInPictureAutomaticallyFromInline = true
      self.pipController = controller
    }
    pipController?.startPictureInPicture()
    return true
  }

  public func stop() {
    pipController?.stopPictureInPicture()
  }
}

extension PiPPetController: AVPictureInPictureSampleBufferPlaybackDelegate {
  public func pictureInPictureController(_ controller: AVPictureInPictureController, setPlaying playing: Bool) {}
  public func pictureInPictureControllerTimeRangeForPlayback(_ controller: AVPictureInPictureController) -> CMTimeRange {
    CMTimeRange(start: .zero, duration: .positiveInfinity)
  }
  public func pictureInPictureControllerIsPlaybackPaused(_ controller: AVPictureInPictureController) -> Bool { false }
  public func pictureInPictureController(_ controller: AVPictureInPictureController, didTransitionToRenderSize newRenderSize: CMVideoDimensions) {}
  public func pictureInPictureController(_ controller: AVPictureInPictureController, skipByInterval skipInterval: CMTime, completion completionHandler: @escaping () -> Void) {
    completionHandler()
  }
}
