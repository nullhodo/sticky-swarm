import * as Mp4Muxer from "mp4-muxer";
import { getFormattedDate } from "../utils/date";

interface CanvasVideoTrack extends MediaStreamTrack {
  requestFrame?: () => void;
}

export class VideoRecorderManager {
  private isRecording = false;
  private canvasElement: HTMLCanvasElement | null = null;
  private readonly targetFps = 60;

  // mp4-muxer / WebCodecs properties
  private muxer: Mp4Muxer.Muxer<Mp4Muxer.ArrayBufferTarget> | null = null;
  private videoEncoder: VideoEncoder | null = null;
  private frameCounter = 0;
  private encodedChunkCount = 0;
  private pendingDurations = new Map<number, number>();

  // Fallback MediaRecorder properties
  private mediaRecorder: MediaRecorder | null = null;
  private mediaStreamTrack: CanvasVideoTrack | null = null;
  private recordedChunks: Blob[] = [];

  private onStateChangeCallback?: (
    recording: boolean,
    elapsedSec: number,
  ) => void;
  private timerIntervalId: ReturnType<typeof setInterval> | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    onStateChange?: (recording: boolean, elapsedSec: number) => void,
  ) {
    this.canvasElement = canvas;
    this.onStateChangeCallback = onStateChange;
  }

  public setCanvas(canvas: HTMLCanvasElement) {
    this.canvasElement = canvas;
  }

  public async startRecording(): Promise<boolean> {
    if (this.isRecording || !this.canvasElement) return false;

    const width = this.canvasElement.width || 800;
    const height = this.canvasElement.height || 600;

    // Even dimensions requirement for H.264
    const roundedWidth = width % 2 === 0 ? width : width - 1;
    const roundedHeight = height % 2 === 0 ? height : height - 1;

    // Check WebCodecs VideoEncoder support
    if (typeof VideoEncoder !== "undefined") {
      try {
        console.log("[mp4-muxer] Initializing WebCodecs MP4 Recording...");

        this.muxer = new Mp4Muxer.Muxer({
          target: new Mp4Muxer.ArrayBufferTarget(),
          video: {
            codec: "avc",
            width: roundedWidth,
            height: roundedHeight,
          },
          fastStart: "in-memory",
          firstTimestampBehavior: "offset",
        });

        this.videoEncoder = new VideoEncoder({
          output: (chunk, meta) => {
            try {
              if (!this.muxer) return;
              const fallbackDuration =
                this.pendingDurations.get(chunk.timestamp) ??
                Math.round(1_000_000 / this.targetFps);
              this.pendingDurations.delete(chunk.timestamp);

              if (
                typeof chunk.duration === "number" &&
                Number.isFinite(chunk.duration) &&
                chunk.duration >= 0
              ) {
                this.muxer.addVideoChunk(chunk, meta);
              } else {
                const data = new Uint8Array(chunk.byteLength);
                chunk.copyTo(data);
                this.muxer.addVideoChunkRaw(
                  data,
                  chunk.type,
                  chunk.timestamp,
                  fallbackDuration,
                  meta,
                );
              }
              this.encodedChunkCount++;
            } catch (err) {
              console.error("[mp4-muxer addVideoChunk error]", err);
            }
          },
          error: (e) => console.error("[mp4-muxer Encoder Error]", e),
        });

        // Use H.264 High Profile Level 5.1 (avc1.640033) or Baseline Level 5.1 (avc1.420033) for full HD / 4K canvas support
        const codecString = "avc1.640033";
        const encoderConfig: VideoEncoderConfig = {
          codec: codecString,
          width: roundedWidth,
          height: roundedHeight,
          bitrate: 15_000_000,
          framerate: this.targetFps,
        };

        const support =
          await VideoEncoder.isConfigSupported(encoderConfig);
        if (support.supported && support.config) {
          await this.videoEncoder.configure(support.config);
        } else {
          // Fallback to baseline level 5.1
          await this.videoEncoder.configure({
            codec: "avc1.420033",
            width: roundedWidth,
            height: roundedHeight,
            bitrate: 15_000_000,
            framerate: this.targetFps,
          });
        }

        this.isRecording = true;
        this.frameCounter = 0;
        this.encodedChunkCount = 0;
        this.pendingDurations.clear();

        this.startTimer();
        return true;
      } catch (err) {
        console.warn(
          "[mp4-muxer] WebCodecs MP4 initialization failed, falling back to MediaRecorder WebM:",
          err,
        );
      }
    }

    // Fallback: MediaRecorder WebM
    try {
      console.log("[MediaRecorder] Initializing 60fps WebM recording...");
      const manualStream = this.canvasElement.captureStream(0);
      const track = manualStream.getVideoTracks()[0] as
        | CanvasVideoTrack
        | undefined;
      const supportsManualFrame =
        typeof track?.requestFrame === "function";

      const stream = supportsManualFrame
        ? manualStream
        : this.canvasElement.captureStream(this.targetFps);
      this.mediaStreamTrack = supportsManualFrame ? (track ?? null) : null;
      this.recordedChunks = [];

      const mimeType = MediaRecorder.isTypeSupported(
        "video/webm;codecs=vp9",
      )
        ? "video/webm;codecs=vp9"
        : "video/webm";

      this.mediaRecorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: 20_000_000,
      });

      this.mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          this.recordedChunks.push(event.data);
        }
      };

      this.mediaRecorder.onstop = () => {
        this.saveMediaRecorderOutput();
      };

      this.mediaRecorder.start(100);
      this.isRecording = true;

      this.startTimer();
      return true;
    } catch (e) {
      console.error("[VideoRecorder] Failed to start recording:", e);
      return false;
    }
  }

  /**
   * Captures the current rendered canvas frame synchronously at the end of each p5 draw() call
   * using fixed 60fps CFR timestamps so no rendered frame is dropped or duplicated.
   */
  public captureFrame(): void {
    if (!this.isRecording || !this.canvasElement) return;

    if (this.videoEncoder) {
      if (this.videoEncoder.state !== "configured") return;

      try {
        const timestamp = Math.round(
          (this.frameCounter * 1_000_000) / this.targetFps,
        );
        const nextTimestamp = Math.round(
          ((this.frameCounter + 1) * 1_000_000) / this.targetFps,
        );
        const duration = Math.max(1000, nextTimestamp - timestamp);
        this.pendingDurations.set(timestamp, duration);

        const keyFrame = this.frameCounter % this.targetFps === 0;
        const videoFrame = new VideoFrame(this.canvasElement, {
          timestamp,
          duration,
        });

        this.videoEncoder.encode(videoFrame, { keyFrame });
        videoFrame.close();

        this.frameCounter++;
      } catch (e) {
        console.error("[mp4-muxer] Error encoding frame:", e);
      }
      return;
    }

    if (this.mediaStreamTrack?.requestFrame) {
      this.mediaStreamTrack.requestFrame();
    }
  }

  public async stopRecording(
    customFilename?: string,
  ): Promise<string | null> {
    if (!this.isRecording) return null;

    this.isRecording = false;
    this.stopTimer();

    if (this.videoEncoder && this.muxer) {
      try {
        console.log(
          "[mp4-muxer] Flushing VideoEncoder and finalizing MP4...",
        );
        await this.videoEncoder.flush();
        if (this.encodedChunkCount === 0) {
          console.warn(
            "[mp4-muxer] No video chunks encoded, skipping save.",
          );
          return null;
        }
        this.muxer.finalize();

        const { buffer } = this.muxer.target;
        const blob = new Blob([buffer], { type: "video/mp4" });
        const timestampString = getFormattedDate();
        const filename =
          customFilename || `sticky-swarm_${timestampString}_video.mp4`;

        const downloadLink = document.createElement("a");
        downloadLink.href = URL.createObjectURL(blob);
        downloadLink.download = filename;
        downloadLink.click();
        URL.revokeObjectURL(downloadLink.href);

        console.log(`[mp4-muxer] Saved MP4 file: ${filename}`);
        return filename;
      } catch (err) {
        console.error("[mp4-muxer finalize error]", err);
      } finally {
        try {
          this.videoEncoder?.close();
        } catch {
          // ignore
        }
        this.videoEncoder = null;
        this.muxer = null;
        this.pendingDurations.clear();
      }
      return null;
    }

    if (this.mediaRecorder && this.mediaRecorder.state !== "inactive") {
      this.mediaRecorder.stop();
    }
    this.mediaStreamTrack = null;
    return null;
  }

  private saveMediaRecorderOutput() {
    const timestampString = getFormattedDate();
    const filename = `sticky-swarm_${timestampString}.webm`;

    const videoBlob = new Blob(this.recordedChunks, {
      type: "video/webm",
    });
    const downloadLink = document.createElement("a");
    downloadLink.href = URL.createObjectURL(videoBlob);
    downloadLink.download = filename;
    downloadLink.click();
    URL.revokeObjectURL(downloadLink.href);

    console.log(`[MediaRecorder] Saved WebM file: ${filename}`);
  }

  private startTimer() {
    if (this.timerIntervalId) clearInterval(this.timerIntervalId);
    const timerStartMs = performance.now();

    const updateTimer = () => {
      const elapsedSec = Math.max(
        0,
        Math.floor((performance.now() - timerStartMs) / 1000),
      );
      if (this.onStateChangeCallback) {
        this.onStateChangeCallback(this.isRecording, elapsedSec);
      }
    };

    updateTimer();
    this.timerIntervalId = setInterval(updateTimer, 1000);
  }

  private stopTimer() {
    if (this.timerIntervalId) {
      clearInterval(this.timerIntervalId);
      this.timerIntervalId = null;
    }
    if (this.onStateChangeCallback) {
      this.onStateChangeCallback(false, 0);
    }
  }
}
