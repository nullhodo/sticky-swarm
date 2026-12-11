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
  private keyFrameInterval = 60;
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

        // Hardware first: Chrome's software H.264 encoder leaves faint trails
        // of moved shapes on flat backgrounds that persist until the next
        // keyframe, whatever the bitrate.
        const candidates: VideoEncoderConfig[] = [];
        for (const hardwareAcceleration of [
          "prefer-hardware",
          "no-preference",
        ] as const) {
          // High / Main / Baseline at Level 5.1, then the same at Level 4.0
          for (const codec of [
            "avc1.640033",
            "avc1.4d0033",
            "avc1.420033",
            "avc1.640028",
            "avc1.4d0028",
            "avc1.420028",
          ]) {
            candidates.push({
              codec,
              width: roundedWidth,
              height: roundedHeight,
              bitrate: 15_000_000,
              framerate: this.targetFps,
              hardwareAcceleration,
            });
          }
        }

        // isConfigSupported can report a hardware encoder that then fails on
        // the first encode, so each candidate is also test-encoded
        let chosen: VideoEncoderConfig | null = null;
        for (const candidate of candidates) {
          const support = await VideoEncoder.isConfigSupported(candidate);
          if (!support.supported) continue;
          const config = support.config ?? candidate;
          if (await this.probeEncoder(config, this.canvasElement)) {
            chosen = config;
            break;
          }
          console.warn(
            `[mp4-muxer] Encoder probe failed: ${config.codec} (${config.hardwareAcceleration})`,
          );
        }
        if (!chosen) throw new Error("No working H.264 encoder config");
        this.videoEncoder.configure(chosen);

        // Frequent keyframes bound how long software-encoder trails survive
        this.keyFrameInterval =
          chosen.hardwareAcceleration === "prefer-hardware" ? 60 : 10;
        console.log(
          `[mp4-muxer] Encoder: ${chosen.codec} (${chosen.hardwareAcceleration}), keyframe every ${this.keyFrameInterval} frames`,
        );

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

        const keyFrame = this.frameCounter % this.keyFrameInterval === 0;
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

  /** Encodes a few frames of the canvas to confirm the config really works. */
  private async probeEncoder(
    config: VideoEncoderConfig,
    canvas: HTMLCanvasElement,
  ): Promise<boolean> {
    let failed = false;
    let outputs = 0;
    const encoder = new VideoEncoder({
      output: () => {
        outputs++;
      },
      error: () => {
        failed = true;
      },
    });
    try {
      encoder.configure(config);
      const frameDuration = Math.round(1_000_000 / this.targetFps);
      for (let i = 0; i < 3; i++) {
        const frame = new VideoFrame(canvas, {
          timestamp: i * frameDuration,
          duration: frameDuration,
        });
        encoder.encode(frame, { keyFrame: i === 0 });
        frame.close();
      }
      await encoder.flush();
      return !failed && outputs > 0;
    } catch {
      return false;
    } finally {
      if (encoder.state !== "closed") encoder.close();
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
        // An encoder that failed mid-recording is already closed; keep
        // whatever it produced before the failure
        if (this.videoEncoder.state !== "closed") {
          await this.videoEncoder.flush();
        }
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
