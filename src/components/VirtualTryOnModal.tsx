import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  Check,
  Download,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Move,
  RotateCcw,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  SplitSquareHorizontal,
  Upload,
  X,
} from 'lucide-react';
import studioModelPortrait from '../assets/images/tryon_model_portrait_1795764148728.jpg';
import type { Locale, Product } from '../shared/marketplaceTypes';
import {
  formatEGP,
  getEffectivePrice,
  type TryOnFinish,
  type TryOnMode,
  type TryOnShade,
  type VirtualTryOnConfig,
} from '../utils/marketplaceLogic';

type TryOnSourceMode = 'camera' | 'studio' | 'upload';

interface AlignmentState {
  offsetX: number; // normalized -0.25 .. 0.25
  offsetY: number; // normalized -0.25 .. 0.25
  scale: number; // 0.65 .. 1.45
  eyeSpacing: number; // 0.75 .. 1.3 (eyeshadow only)
}

interface DetectedFaceAnchor {
  cx: number;
  cy: number;
  width: number;
  height: number;
}

interface BrowserFaceDetector {
  detect: (
    source: HTMLVideoElement | HTMLCanvasElement | HTMLImageElement,
  ) => Promise<Array<{ boundingBox: { x: number; y: number; width: number; height: number } }>>;
}

interface VirtualTryOnModalProps {
  product: Product;
  config: VirtualTryOnConfig;
  locale: Locale;
  initialVariantLabel?: string;
  onSelectVariant: (variantLabel: string) => void;
  onAddToBag: (variantLabel?: string) => void;
  onClose: () => void;
}

const STUDIO_DEFAULT_ALIGNMENT: AlignmentState = {
  offsetX: 0,
  offsetY: 0,
  scale: 1,
  eyeSpacing: 1,
};

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const cleaned = hex.replace('#', '');
  const full =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((c) => c + c)
          .join('')
      : cleaned;
  const parsed = Number.parseInt(full, 16);
  if (Number.isNaN(parsed)) return { r: 185, g: 91, b: 110 };
  return {
    r: (parsed >> 16) & 255,
    g: (parsed >> 8) & 255,
    b: parsed & 255,
  };
}

function drawCoverSource(
  ctx: CanvasRenderingContext2D,
  source: HTMLVideoElement | HTMLImageElement,
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
  mirror: boolean,
) {
  if (!srcW || !srcH) return;
  const srcRatio = srcW / srcH;
  const dstRatio = dstW / dstH;
  let drawW = dstW;
  let drawH = dstH;
  let dx = 0;
  let dy = 0;

  if (srcRatio > dstRatio) {
    drawH = dstH;
    drawW = dstH * srcRatio;
    dx = (dstW - drawW) / 2;
  } else {
    drawW = dstW;
    drawH = dstW / srcRatio;
    dy = (dstH - drawH) / 2;
  }

  ctx.save();
  if (mirror) {
    ctx.translate(dstW, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(source, dx, dy, drawW, drawH);
  ctx.restore();
}

function drawLipstickOverlay(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  halfW: number,
  lipH: number,
  shade: TryOnShade,
  finish: TryOnFinish,
  intensity: number,
) {
  const { r, g, b } = hexToRgb(shade.hex);

  const traceLipPath = () => {
    ctx.beginPath();
    // Left corner -> upper cupid's bow -> right corner
    ctx.moveTo(cx - halfW, cy + lipH * 0.04);
    ctx.bezierCurveTo(
      cx - halfW * 0.62,
      cy - lipH * 0.56,
      cx - halfW * 0.22,
      cy - lipH * 0.62,
      cx,
      cy - lipH * 0.28,
    );
    ctx.bezierCurveTo(
      cx + halfW * 0.22,
      cy - lipH * 0.62,
      cx + halfW * 0.62,
      cy - lipH * 0.56,
      cx + halfW,
      cy + lipH * 0.04,
    );
    // Right corner -> rounded lower lip -> left corner
    ctx.bezierCurveTo(
      cx + halfW * 0.66,
      cy + lipH * 0.78,
      cx + halfW * 0.26,
      cy + lipH * 0.88,
      cx,
      cy + lipH * 0.86,
    );
    ctx.bezierCurveTo(
      cx - halfW * 0.26,
      cy + lipH * 0.88,
      cx - halfW * 0.66,
      cy + lipH * 0.78,
      cx - halfW,
      cy + lipH * 0.04,
    );
    ctx.closePath();
  };

  // Pass 1: Multiply pigment tint for natural skin texture preservation
  ctx.save();
  ctx.filter = 'blur(3.2px)';
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${Math.min(0.95, intensity * 0.92)})`;
  traceLipPath();
  ctx.fill();

  // Pass 2: Soft color saturation lift so rich/light shades remain true-to-pan
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${Math.min(0.65, intensity * 0.42)})`;
  traceLipPath();
  ctx.fill();

  // Pass 3: Subtle lip seam shadow for dimensional realism
  ctx.filter = 'blur(1.5px)';
  ctx.globalCompositeOperation = 'multiply';
  ctx.strokeStyle = `rgba(${Math.max(0, r - 65)}, ${Math.max(0, g - 55)}, ${Math.max(0, b - 55)}, ${intensity * 0.45})`;
  ctx.lineWidth = Math.max(1.2, lipH * 0.07);
  ctx.beginPath();
  ctx.moveTo(cx - halfW * 0.88, cy + lipH * 0.06);
  ctx.quadraticCurveTo(cx, cy + lipH * 0.14, cx + halfW * 0.88, cy + lipH * 0.06);
  ctx.stroke();

  // Pass 4: Specular finish sheen for satin & shimmer
  if (finish === 'satin' || finish === 'shimmer') {
    ctx.filter = finish === 'shimmer' ? 'blur(2.5px)' : 'blur(4px)';
    ctx.globalCompositeOperation = 'screen';
    const sheenAlpha = finish === 'shimmer' ? 0.38 : 0.22;
    const grad = ctx.createRadialGradient(
      cx,
      cy + lipH * 0.34,
      lipH * 0.05,
      cx,
      cy + lipH * 0.34,
      halfW * 0.56,
    );
    grad.addColorStop(0, `rgba(255, 245, 248, ${sheenAlpha * intensity})`);
    grad.addColorStop(0.55, `rgba(255, 230, 236, ${sheenAlpha * 0.4 * intensity})`);
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(cx, cy + lipH * 0.36, halfW * 0.54, lipH * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();

    if (finish === 'shimmer') {
      // Cupid's bow micro-highlight
      ctx.fillStyle = `rgba(255, 248, 242, ${0.32 * intensity})`;
      ctx.beginPath();
      ctx.ellipse(cx - halfW * 0.2, cy - lipH * 0.22, halfW * 0.18, lipH * 0.09, -0.15, 0, Math.PI * 2);
      ctx.ellipse(cx + halfW * 0.2, cy - lipH * 0.22, halfW * 0.18, lipH * 0.09, 0.15, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawEyeshadowOverlay(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  eyeY: number,
  eyeOffsetX: number,
  eyeWidth: number,
  eyeHeight: number,
  shade: TryOnShade,
  finish: TryOnFinish,
  intensity: number,
) {
  const { r, g, b } = hexToRgb(shade.hex);

  const drawSingleLid = (side: -1 | 1) => {
    const ex = centerX + side * eyeOffsetX;
    const halfW = eyeWidth * 0.56;

    const traceUpperLid = () => {
      ctx.beginPath();
      // Inner eye corner
      const innerX = ex - side * halfW * 0.85;
      const outerX = ex + side * halfW * 1.12;
      ctx.moveTo(innerX, eyeY + eyeHeight * 0.12);
      // Sweeping crease arch toward outer wing
      ctx.bezierCurveTo(
        ex - side * halfW * 0.25,
        eyeY - eyeHeight * 1.18,
        ex + side * halfW * 0.65,
        eyeY - eyeHeight * 1.15,
        outerX,
        eyeY - eyeHeight * 0.18,
      );
      // Taper back along upper lash line
      ctx.bezierCurveTo(
        ex + side * halfW * 0.45,
        eyeY - eyeHeight * 0.02,
        ex - side * halfW * 0.35,
        eyeY - eyeHeight * 0.14,
        innerX,
        eyeY + eyeHeight * 0.12,
      );
      ctx.closePath();
    };

    ctx.save();
    ctx.filter = 'blur(6px)';
    ctx.globalCompositeOperation = 'multiply';
    const grad = ctx.createRadialGradient(
      ex + side * halfW * 0.15,
      eyeY - eyeHeight * 0.35,
      eyeHeight * 0.1,
      ex + side * halfW * 0.1,
      eyeY - eyeHeight * 0.35,
      halfW * 1.25,
    );
    grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${Math.min(0.88, intensity * 0.92)})`);
    grad.addColorStop(0.65, `rgba(${r}, ${g}, ${b}, ${Math.min(0.6, intensity * 0.55)})`);
    grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
    ctx.fillStyle = grad;
    traceUpperLid();
    ctx.fill();

    // Soft color pass so pastel/champagne shades show luminously
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${Math.min(0.5, intensity * 0.36)})`;
    traceUpperLid();
    ctx.fill();

    // Shimmer / Satin lid gleam
    if (finish === 'shimmer' || finish === 'satin') {
      ctx.filter = finish === 'shimmer' ? 'blur(3.5px)' : 'blur(5px)';
      ctx.globalCompositeOperation = 'screen';
      const gleamAlpha = finish === 'shimmer' ? 0.52 : 0.24;
      const gleamGrad = ctx.createRadialGradient(
        ex - side * halfW * 0.05,
        eyeY - eyeHeight * 0.26,
        1,
        ex - side * halfW * 0.05,
        eyeY - eyeHeight * 0.26,
        halfW * 0.72,
      );
      gleamGrad.addColorStop(0, `rgba(255, 246, 236, ${gleamAlpha * intensity})`);
      gleamGrad.addColorStop(0.55, `rgba(${Math.min(255, r + 60)}, ${Math.min(255, g + 50)}, ${Math.min(255, b + 50)}, ${gleamAlpha * 0.45 * intensity})`);
      gleamGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = gleamGrad;
      ctx.beginPath();
      ctx.ellipse(
        ex - side * halfW * 0.04,
        eyeY - eyeHeight * 0.28,
        halfW * 0.62,
        eyeHeight * 0.36,
        side * -0.12,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }

    ctx.restore();
  };

  drawSingleLid(-1);
  drawSingleLid(1);
}

function drawFaceGuide(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  mode: TryOnMode,
  cx: number,
  cy: number,
) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 6]);
  // Subtle oval face frame
  ctx.beginPath();
  ctx.ellipse(width * 0.5, height * 0.47, width * 0.25, height * 0.32, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Gentle target crosshair near lips or eyes
  ctx.strokeStyle = 'rgba(252, 249, 247, 0.45)';
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(cx, cy, mode === 'lipstick' ? 4 : 3, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function VirtualTryOnModal({
  product,
  config,
  locale,
  initialVariantLabel,
  onSelectVariant,
  onAddToBag,
  onClose,
}: VirtualTryOnModalProps) {
  const isAr = locale === 'ar';

  const initialShade = useMemo(() => {
    if (initialVariantLabel) {
      const matched = config.shades.find((s) => s.variantLabel === initialVariantLabel);
      if (matched) return matched;
    }
    return config.shades[0];
  }, [config.shades, initialVariantLabel]);

  const [sourceMode, setSourceMode] = useState<TryOnSourceMode>('camera');
  const [cameraState, setCameraState] = useState<'idle' | 'requesting' | 'live' | 'error'>('idle');
  const [cameraErrorMsg, setCameraErrorMsg] = useState<string | null>(null);

  const [selectedShadeId, setSelectedShadeId] = useState<string>(initialShade.id);
  const [finish, setFinish] = useState<TryOnFinish>(initialShade.finish);
  const [intensity, setIntensity] = useState<number>(initialShade.defaultIntensity);
  const [alignment, setAlignment] = useState<AlignmentState>(STUDIO_DEFAULT_ALIGNMENT);
  const [showGuide, setShowGuide] = useState<boolean>(true);
  const [compareSplit, setCompareSplit] = useState<boolean>(false);
  const [splitRatio, setSplitRatio] = useState<number>(0.5);
  const [showAdjustPanel, setShowAdjustPanel] = useState<boolean>(false);
  const [addedFeedback, setAddedFeedback] = useState<boolean>(false);
  const [savedSnapshotFeedback, setSavedSnapshotFeedback] = useState<boolean>(false);
  const [faceTrackingActive, setFaceTrackingActive] = useState<boolean>(false);
  const [uploadedPhotoUrl, setUploadedPhotoUrl] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const studioImgRef = useRef<HTMLImageElement | null>(null);
  const uploadImgRef = useRef<HTMLImageElement | null>(null);
  const detectedFaceRef = useRef<DetectedFaceAnchor | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const draggingRef = useRef<{
    active: boolean;
    mode: 'align' | 'split';
    startX: number;
    startY: number;
    origOffsetX: number;
    origOffsetY: number;
  }>({
    active: false,
    mode: 'align',
    startX: 0,
    startY: 0,
    origOffsetX: 0,
    origOffsetY: 0,
  });

  const activeShade = useMemo(
    () => config.shades.find((s) => s.id === selectedShadeId) ?? config.shades[0],
    [config.shades, selectedShadeId],
  );

  // Preload built-in studio model portrait
  useEffect(() => {
    const img = new Image();
    img.src = studioModelPortrait;
    img.onload = () => {
      studioImgRef.current = img;
    };
  }, []);

  // Load uploaded photo when present
  useEffect(() => {
    if (!uploadedPhotoUrl) {
      uploadImgRef.current = null;
      return;
    }
    const img = new Image();
    img.src = uploadedPhotoUrl;
    img.onload = () => {
      uploadImgRef.current = img;
    };
    return () => {
      URL.revokeObjectURL(uploadedPhotoUrl);
    };
  }, [uploadedPhotoUrl]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    detectedFaceRef.current = null;
    setFaceTrackingActive(false);
  }, []);

  const startCamera = useCallback(async () => {
    stopCamera();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraState('error');
      setCameraErrorMsg(
        isAr
          ? 'الكاميرا غير مدعومة في هذا المتصفح. يمكنك استخدام موديل الاستوديو أو رفع صورة.'
          : 'Camera access is not available in this browser. Switch to Studio Model or upload a selfie to test shades.',
      );
      return;
    }

    setCameraState('requesting');
    setCameraErrorMsg(null);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 960 },
          height: { ideal: 1200 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraState('live');
    } catch (err) {
      const errName = err instanceof Error ? err.name : '';
      setCameraState('error');
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        setCameraErrorMsg(
          isAr
            ? 'تم رفض إذن الكاميرا. اسمح بالوصول للكاميرا أو استخدم موديل الاستوديو أو ارفع صورتك.'
            : 'Camera permission was declined. Allow camera access or try shades instantly on our Studio Model or your own photo.',
        );
      } else {
        setCameraErrorMsg(
          isAr
            ? 'تعذر العثور على كاميرا متصلة. يمكنك تجربة الدرجات فوراً على موديل الاستوديو أو برفع صورة.'
            : 'No front camera was detected on this device. Test shades live on our Studio Model or upload a selfie.',
        );
      }
    }
  }, [isAr, stopCamera]);

  // Manage camera lifecycle based on active sourceMode
  useEffect(() => {
    if (sourceMode === 'camera') {
      void startCamera();
    } else {
      stopCamera();
      setCameraState('idle');
    }
    return () => {
      stopCamera();
    };
  }, [sourceMode, startCamera, stopCamera]);

  // Opportunistic browser FaceDetector tracking in Live Camera mode (when supported)
  useEffect(() => {
    if (sourceMode !== 'camera' || cameraState !== 'live') return;
    const FaceDetectorCtor = (window as unknown as { FaceDetector?: new (opts?: { fastMode?: boolean; maxDetectedFaces?: number }) => BrowserFaceDetector }).FaceDetector;
    if (!FaceDetectorCtor) return;

    let cancelled = false;
    let detector: BrowserFaceDetector | null = null;
    try {
      detector = new FaceDetectorCtor({ fastMode: true, maxDetectedFaces: 1 });
    } catch {
      return;
    }

    const intervalId = window.setInterval(async () => {
      const video = videoRef.current;
      if (cancelled || !detector || !video || video.readyState < 2 || !video.videoWidth) return;
      try {
        const faces = await detector.detect(video);
        if (cancelled) return;
        if (faces.length > 0) {
          const box = faces[0].boundingBox;
          // Mirror X because video preview is horizontally flipped like a mirror
          const mirroredCx = 1 - (box.x + box.width / 2) / video.videoWidth;
          const cy = (box.y + box.height / 2) / video.videoHeight;
          const normW = box.width / video.videoWidth;
          const normH = box.height / video.videoHeight;

          const prev = detectedFaceRef.current;
          if (!prev) {
            detectedFaceRef.current = { cx: mirroredCx, cy, width: normW, height: normH };
          } else {
            // Smooth lerp to avoid jitter
            const alpha = 0.28;
            detectedFaceRef.current = {
              cx: prev.cx + (mirroredCx - prev.cx) * alpha,
              cy: prev.cy + (cy - prev.cy) * alpha,
              width: prev.width + (normW - prev.width) * alpha,
              height: prev.height + (normH - prev.height) * alpha,
            };
          }
          setFaceTrackingActive(true);
        }
      } catch {
        // Ignore transient detector errors
      }
    }, 180);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [sourceMode, cameraState]);

  // Lock body scroll & close on Escape
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [onClose]);

  // Real-time Canvas compositing loop
  useEffect(() => {
    let rafId = 0;

    const renderFrame = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          ctx.clearRect(0, 0, w, h);

          // Fill warm editorial backdrop
          ctx.fillStyle = '#F5ECEA';
          ctx.fillRect(0, 0, w, h);

          let hasVisualSource = false;

          if (sourceMode === 'camera' && cameraState === 'live' && videoRef.current && videoRef.current.readyState >= 2) {
            drawCoverSource(
              ctx,
              videoRef.current,
              videoRef.current.videoWidth,
              videoRef.current.videoHeight,
              w,
              h,
              true,
            );
            hasVisualSource = true;
          } else if (sourceMode === 'studio' && studioImgRef.current) {
            drawCoverSource(
              ctx,
              studioImgRef.current,
              studioImgRef.current.naturalWidth,
              studioImgRef.current.naturalHeight,
              w,
              h,
              false,
            );
            hasVisualSource = true;
          } else if (sourceMode === 'upload' && uploadImgRef.current) {
            drawCoverSource(
              ctx,
              uploadImgRef.current,
              uploadImgRef.current.naturalWidth,
              uploadImgRef.current.naturalHeight,
              w,
              h,
              false,
            );
            hasVisualSource = true;
          }

          if (hasVisualSource) {
            // Compute anchor coordinates calibrated per source
            let lipCx = w * 0.503;
            let lipCy = h * 0.498;
            let lipHalfW = w * 0.075;
            let lipH = h * 0.024;

            let eyeCenterX = w * 0.503;
            let eyeY = h * 0.351;
            let eyeOffsetX = w * 0.095;
            let eyeW = w * 0.115;
            let eyeH = h * 0.024;

            if (sourceMode === 'camera') {
              const face = detectedFaceRef.current;
              if (face) {
                lipCx = face.cx * w;
                lipCy = (face.cy + face.height * 0.27) * h;
                lipHalfW = face.width * w * 0.19;
                lipH = face.height * h * 0.068;

                eyeCenterX = face.cx * w;
                eyeY = (face.cy - face.height * 0.13) * h;
                eyeOffsetX = face.width * w * 0.215;
                eyeW = face.width * w * 0.255;
                eyeH = face.height * h * 0.064;
              } else {
                // Ergonomic front-camera framing defaults
                lipCx = w * 0.5;
                lipCy = h * 0.61;
                lipHalfW = w * 0.092;
                lipH = h * 0.029;

                eyeCenterX = w * 0.5;
                eyeY = h * 0.43;
                eyeOffsetX = w * 0.112;
                eyeW = w * 0.13;
                eyeH = h * 0.028;
              }
            } else if (sourceMode === 'upload') {
              lipCx = w * 0.5;
              lipCy = h * 0.58;
              lipHalfW = w * 0.088;
              lipH = h * 0.027;

              eyeCenterX = w * 0.5;
              eyeY = h * 0.41;
              eyeOffsetX = w * 0.105;
              eyeW = w * 0.125;
              eyeH = h * 0.026;
            }

            // Apply user alignment adjustments
            const finalLipCx = lipCx + alignment.offsetX * w;
            const finalLipCy = lipCy + alignment.offsetY * h;
            const finalLipHalfW = lipHalfW * alignment.scale;
            const finalLipH = lipH * alignment.scale;

            const finalEyeCx = eyeCenterX + alignment.offsetX * w;
            const finalEyeY = eyeY + alignment.offsetY * h;
            const finalEyeOffsetX = eyeOffsetX * alignment.scale * alignment.eyeSpacing;
            const finalEyeW = eyeW * alignment.scale;
            const finalEyeH = eyeH * alignment.scale;

            // Clip to right side of Before/After split when comparison is enabled
            ctx.save();
            if (compareSplit) {
              const splitX = w * splitRatio;
              ctx.beginPath();
              ctx.rect(splitX, 0, w - splitX, h);
              ctx.clip();
            }

            if (config.mode === 'lipstick') {
              drawLipstickOverlay(
                ctx,
                finalLipCx,
                finalLipCy,
                finalLipHalfW,
                finalLipH,
                activeShade,
                finish,
                intensity,
              );
            } else {
              drawEyeshadowOverlay(
                ctx,
                finalEyeCx,
                finalEyeY,
                finalEyeOffsetX,
                finalEyeW,
                finalEyeH,
                activeShade,
                finish,
                intensity,
              );
            }
            ctx.restore();

            // Draw subtle face alignment guide in camera/upload modes when toggled on
            if (showGuide && sourceMode !== 'studio') {
              drawFaceGuide(
                ctx,
                w,
                h,
                config.mode,
                config.mode === 'lipstick' ? finalLipCx : finalEyeCx,
                config.mode === 'lipstick' ? finalLipCy : finalEyeY,
              );
            }

            // Draw Before / After vertical divider line
            if (compareSplit) {
              const splitX = w * splitRatio;
              ctx.save();
              ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.moveTo(splitX, 0);
              ctx.lineTo(splitX, h);
              ctx.stroke();

              // Center handle circle
              ctx.fillStyle = '#5B1D30';
              ctx.strokeStyle = '#FFFFFF';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.arc(splitX, h * 0.5, 14, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();

              // Tiny arrows inside handle
              ctx.fillStyle = '#FFFFFF';
              ctx.font = '600 11px sans-serif';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText('‹ ›', splitX, h * 0.5);
              ctx.restore();
            }
          }
        }
      }

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, [
    activeShade,
    alignment,
    cameraState,
    compareSplit,
    config.mode,
    finish,
    intensity,
    showGuide,
    sourceMode,
    splitRatio,
  ]);

  const handleSelectShade = (shade: TryOnShade) => {
    setSelectedShadeId(shade.id);
    setFinish(shade.finish);
    setIntensity(shade.defaultIntensity);
    if (shade.variantLabel) {
      onSelectVariant(shade.variantLabel);
    }
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setUploadedPhotoUrl(url);
    setSourceMode('upload');
    setAlignment(STUDIO_DEFAULT_ALIGNMENT);
    setShowGuide(false);
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const normX = (e.clientX - rect.left) / rect.width;

    // If split comparison is active and pointer is near divider, drag split line
    if (compareSplit && Math.abs(normX - splitRatio) < 0.08) {
      draggingRef.current = {
        active: true,
        mode: 'split',
        startX: e.clientX,
        startY: e.clientY,
        origOffsetX: alignment.offsetX,
        origOffsetY: alignment.offsetY,
      };
    } else {
      draggingRef.current = {
        active: true,
        mode: 'align',
        startX: e.clientX,
        startY: e.clientY,
        origOffsetX: alignment.offsetX,
        origOffsetY: alignment.offsetY,
      };
    }
    canvas.setPointerCapture(e.pointerId);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggingRef.current.active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();

    if (draggingRef.current.mode === 'split') {
      const nextRatio = Math.min(0.9, Math.max(0.1, (e.clientX - rect.left) / rect.width));
      setSplitRatio(nextRatio);
      return;
    }

    const dx = (e.clientX - draggingRef.current.startX) / rect.width;
    const dy = (e.clientY - draggingRef.current.startY) / rect.height;
    setAlignment((prev) => ({
      ...prev,
      offsetX: Math.max(-0.25, Math.min(0.25, draggingRef.current.origOffsetX + dx)),
      offsetY: Math.max(-0.25, Math.min(0.25, draggingRef.current.origOffsetY + dy)),
    }));
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggingRef.current.active) return;
    draggingRef.current.active = false;
    try {
      canvasRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture already released
    }
  };

  const handleSaveSnapshot = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    const slug = activeShade.nameEn
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    link.href = dataUrl;
    link.download = `glowly-tryon-${slug || 'look'}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setSavedSnapshotFeedback(true);
    window.setTimeout(() => setSavedSnapshotFeedback(false), 2200);
  };

  const handleAddShadeToBag = () => {
    onAddToBag(activeShade.variantLabel);
    setAddedFeedback(true);
    window.setTimeout(() => setAddedFeedback(false), 2000);
  };

  const unitPrice = useMemo(() => {
    const varObj = product.variants.find((v) => v.label === activeShade.variantLabel);
    return getEffectivePrice(product) + (varObj?.priceDeltaEgp ?? 0);
  }, [activeShade.variantLabel, product]);

  const modeLabel =
    config.mode === 'lipstick'
      ? isAr
        ? 'تجربة أحمر الشفاه المباشرة'
        : 'Live Lipstick Try-On'
      : isAr
        ? 'تجربة ظلال العيون المباشرة'
        : 'Live Eyeshadow Try-On';

  return (
    <div
      className="fixed inset-0 z-50 bg-[#23191C]/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={modeLabel}
    >
      <div className="bg-[#FCF9F7] border border-[#EADDE0] rounded-3xl shadow-2xl w-full max-w-5xl max-h-[94vh] overflow-hidden flex flex-col">
        {/* Top Modal Header */}
        <div className="px-5 py-4 bg-white border-b border-[#EADDE0] flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#B95B6E]">
              {product.brand} · {modeLabel}
            </p>
            <h2 className="font-serif text-lg sm:text-xl text-[#23191C] truncate">
              {isAr ? product.nameAr : product.nameEn}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleSaveSnapshot}
              disabled={sourceMode === 'camera' && cameraState !== 'live'}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#EADDE0] bg-white text-xs font-semibold text-[#5B1D30] hover:bg-[#FCF5F6] disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              {savedSnapshotFeedback ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#2F6F5E]" />
                  <span>{isAr ? 'تم الحفظ' : 'Saved'}</span>
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{isAr ? 'حفظ الإطلالة' : 'Save Look'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label={isAr ? 'إغلاق التجربة الافتراضية' : 'Close Virtual Try-On'}
              className="p-2 rounded-xl border border-[#EADDE0] bg-white text-[#55474B] hover:text-[#5B1D30] hover:bg-[#FCF5F6]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body Grid: Live Viewport (Left) + Shade & Finish Studio (Right) */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
          {/* Live Canvas Stage */}
          <div className="lg:col-span-7 bg-[#23191C] relative flex flex-col items-center justify-center p-4 sm:p-6 min-h-[380px]">
            {/* Hidden video element feeding live frames into canvas */}
            <video ref={videoRef} playsInline muted className="hidden" />
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoUpload}
              className="hidden"
            />

            {/* Source Switcher Toolbar */}
            <div className="w-full max-w-[440px] flex items-center justify-between gap-2 mb-3">
              <div className="inline-flex bg-white/10 p-1 rounded-xl border border-white/15">
                <button
                  type="button"
                  onClick={() => {
                    setSourceMode('camera');
                    setAlignment(STUDIO_DEFAULT_ALIGNMENT);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    sourceMode === 'camera'
                      ? 'bg-white text-[#5B1D30]'
                      : 'text-white/80 hover:text-white'
                  }`}
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>{isAr ? 'كاميرا مباشرة' : 'Live Camera'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSourceMode('studio');
                    setAlignment(STUDIO_DEFAULT_ALIGNMENT);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    sourceMode === 'studio'
                      ? 'bg-white text-[#5B1D30]'
                      : 'text-white/80 hover:text-white'
                  }`}
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>{isAr ? 'موديل الاستوديو' : 'Studio Model'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    sourceMode === 'upload'
                      ? 'bg-white text-[#5B1D30]'
                      : 'text-white/80 hover:text-white'
                  }`}
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{isAr ? 'رفع صورة' : 'Upload Photo'}</span>
                </button>
              </div>
            </div>

            {/* Interactive Canvas Container */}
            <div className="relative w-full max-w-[440px] aspect-[3/4] rounded-2xl overflow-hidden border border-white/15 bg-[#1B1316] shadow-xl">
              <canvas
                ref={canvasRef}
                width={600}
                height={800}
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={handleCanvasPointerUp}
                onPointerCancel={handleCanvasPointerUp}
                className="w-full h-full object-cover touch-none cursor-grab active:cursor-grabbing"
              />

              {/* Before / After Corner Labels */}
              {compareSplit && (sourceMode !== 'camera' || cameraState === 'live') && (
                <>
                  <span className="pointer-events-none absolute top-3 start-3 px-2.5 py-1 rounded-md bg-black/55 text-white text-[11px] font-semibold backdrop-blur-sm">
                    {isAr ? 'قبل' : 'Before'}
                  </span>
                  <span className="pointer-events-none absolute top-3 end-3 px-2.5 py-1 rounded-md bg-[#5B1D30]/85 text-white text-[11px] font-semibold backdrop-blur-sm">
                    {isAr ? 'بعد' : 'After'}
                  </span>
                </>
              )}

              {/* Camera Requesting Overlay */}
              {sourceMode === 'camera' && cameraState === 'requesting' && (
                <div className="absolute inset-0 bg-[#23191C]/85 flex flex-col items-center justify-center text-center p-6 space-y-3 text-white">
                  <Camera className="w-8 h-8 text-[#E5B8C1]" />
                  <p className="font-serif text-lg">
                    {isAr ? 'جاري تشغيل الكاميرا...' : 'Starting Front Camera...'}
                  </p>
                  <p className="text-xs text-white/75 max-w-xs">
                    {isAr
                      ? 'يرجى الموافقة على إذن الكاميرا في المتصفح لتجربة الدرجة مباشرة. تتم المعالجة بالكامل على جهازك.'
                      : 'Please allow camera access to preview shades in real time. All video processing stays private on your device.'}
                  </p>
                </div>
              )}

              {/* Camera Denied / Unavailable Fallback Overlay */}
              {sourceMode === 'camera' && cameraState === 'error' && (
                <div className="absolute inset-0 bg-[#23191C]/92 flex flex-col items-center justify-center text-center p-6 space-y-4 text-white">
                  <div className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center">
                    <CameraOff className="w-6 h-6 text-[#E5B8C1]" />
                  </div>
                  <div className="space-y-1.5 max-w-xs">
                    <h3 className="font-serif text-lg">
                      {isAr ? 'الكاميرا غير متاحة حالياً' : 'Camera Unavailable'}
                    </h3>
                    <p className="text-xs text-white/75 leading-relaxed">{cameraErrorMsg}</p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setSourceMode('studio');
                        setAlignment(STUDIO_DEFAULT_ALIGNMENT);
                      }}
                      className="px-4 py-2.5 rounded-xl bg-[#B95B6E] text-white text-xs font-semibold hover:bg-[#9D4558] whitespace-nowrap shrink-0"
                    >
                      {isAr ? 'استخدم موديل الاستوديو' : 'Try on Studio Model'}
                    </button>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-4 py-2.5 rounded-xl bg-white/15 text-white text-xs font-semibold hover:bg-white/25 whitespace-nowrap shrink-0"
                    >
                      {isAr ? 'ارفع صورتك' : 'Upload Selfie'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void startCamera()}
                      className="px-3.5 py-2.5 rounded-xl border border-white/25 text-white/90 text-xs font-semibold hover:bg-white/10 whitespace-nowrap shrink-0"
                    >
                      {isAr ? 'إعادة المحاولة' : 'Retry Camera'}
                    </button>
                  </div>
                </div>
              )}

              {/* Active Shade Caption Strip at Bottom of Canvas */}
              {(sourceMode !== 'camera' || cameraState === 'live') && (
                <div className="pointer-events-none absolute bottom-3 inset-x-3 flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#23191C]/72 backdrop-blur-md text-white text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-white/80 shrink-0"
                      style={{ backgroundColor: activeShade.hex }}
                    />
                    <span className="font-semibold truncate">
                      {isAr ? activeShade.nameAr : activeShade.nameEn}
                    </span>
                    <span className="text-white/70 capitalize shrink-0">· {finish}</span>
                  </div>
                  <span className="text-[11px] text-white/80 tabular-nums shrink-0">
                    {Math.round(intensity * 100)}%
                  </span>
                </div>
              )}
            </div>

            {/* Quick Viewport Controls Under Canvas */}
            <div className="w-full max-w-[440px] flex flex-wrap items-center justify-between gap-2 mt-3 text-xs">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCompareSplit((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    compareSplit
                      ? 'bg-[#B95B6E] border-[#B95B6E] text-white'
                      : 'bg-white/10 border-white/15 text-white/85 hover:bg-white/20'
                  }`}
                >
                  <SplitSquareHorizontal className="w-3.5 h-3.5" />
                  <span>{isAr ? 'مقارنة قبل / بعد' : 'Before / After'}</span>
                </button>

                {sourceMode !== 'studio' && (
                  <button
                    type="button"
                    onClick={() => setShowGuide((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-white/15 bg-white/10 text-white/85 hover:bg-white/20 text-xs font-semibold whitespace-nowrap shrink-0"
                  >
                    {showGuide ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    <span>{isAr ? 'دليل الوجه' : 'Face Guide'}</span>
                  </button>
                )}
              </div>

              <span className="text-[11px] text-white/70 inline-flex items-center gap-1">
                <Move className="w-3 h-3" />
                {faceTrackingActive && sourceMode === 'camera'
                  ? isAr
                    ? 'تتبع الوجه نشط · اسحب للتعديل'
                    : 'Auto-tracking · drag to fine-tune'
                  : isAr
                    ? 'اسحب على الصورة لضبط الموضع'
                    : 'Drag on preview to align'}
              </span>
            </div>
          </div>

          {/* Right Controls Column */}
          <div className="lg:col-span-5 p-5 sm:p-6 flex flex-col justify-between gap-6 bg-[#FCF9F7]">
            <div className="space-y-6">
              {/* Shade Palette Selector */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8C6D76]">
                    {config.mode === 'lipstick'
                      ? isAr
                        ? 'اختر درجة أحمر الشفاه'
                        : 'Select Lip Shade'
                      : isAr
                        ? 'اختر درجة ظلال العيون'
                        : 'Select Eyeshadow Pan'}
                  </p>
                  <span className="text-xs font-semibold text-[#5B1D30]">
                    {isAr ? activeShade.nameAr : activeShade.nameEn}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2.5">
                  {config.shades.map((shade) => {
                    const isSelected = shade.id === activeShade.id;
                    return (
                      <button
                        key={shade.id}
                        type="button"
                        onClick={() => handleSelectShade(shade)}
                        className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-start transition-all ${
                          isSelected
                            ? 'bg-white border-[#5B1D30] ring-1 ring-[#5B1D30] shadow-xs'
                            : 'bg-white/80 border-[#EADDE0] hover:border-[#B95B6E]'
                        }`}
                      >
                        <span
                          className="w-7 h-7 rounded-full border border-black/10 shrink-0 flex items-center justify-center"
                          style={{ backgroundColor: shade.hex }}
                        >
                          {isSelected && <Check className="w-3.5 h-3.5 text-white drop-shadow" />}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#23191C] truncate">
                            {isAr ? shade.nameAr : shade.nameEn}
                          </p>
                          <p className="text-[11px] text-[#7D6B70] capitalize">{shade.finish}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Finish Switcher */}
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8C6D76]">
                  {isAr ? 'اللمسة النهائية' : 'Finish'}
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {(['matte', 'satin', 'shimmer'] as TryOnFinish[]).map((f) => {
                    const labels: Record<TryOnFinish, { en: string; ar: string }> = {
                      matte: { en: 'Matte', ar: 'مطفي' },
                      satin: { en: 'Satin', ar: 'ساتان' },
                      shimmer: { en: 'Shimmer', ar: 'لامع' },
                    };
                    const active = finish === f;
                    return (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setFinish(f)}
                        className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-[#5B1D30] text-white border-[#5B1D30]'
                            : 'bg-white text-[#43373A] border-[#EADDE0] hover:border-[#B95B6E]'
                        }`}
                      >
                        {isAr ? labels[f].ar : labels[f].en}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Pigment Intensity Slider */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="tryon-intensity" className="font-semibold text-[#23191C]">
                    {isAr ? 'كثافة اللون' : 'Shade Intensity'}
                  </label>
                  <span className="font-semibold text-[#5B1D30] tabular-nums">
                    {Math.round(intensity * 100)}%
                  </span>
                </div>
                <input
                  id="tryon-intensity"
                  type="range"
                  min={20}
                  max={95}
                  value={Math.round(intensity * 100)}
                  onChange={(e) => setIntensity(Number(e.target.value) / 100)}
                  className="w-full accent-[#5B1D30]"
                />
                <div className="flex justify-between text-[11px] text-[#7D6B70]">
                  <span>{isAr ? 'خفيف طبيعي' : 'Sheer Tint'}</span>
                  <span>{isAr ? 'تغطية كاملة' : 'Full Pigment'}</span>
                </div>
              </div>

              {/* Collapsible Fine-Tune Alignment Controls */}
              <div className="bg-white border border-[#EADDE0] rounded-2xl p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAdjustPanel((prev) => !prev)}
                    className="inline-flex items-center gap-2 text-xs font-semibold text-[#23191C] hover:text-[#5B1D30]"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 text-[#B95B6E]" />
                    <span>
                      {isAr ? 'ضبط موضع وحجم الملامح' : 'Fine-Tune Alignment & Fit'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAlignment(STUDIO_DEFAULT_ALIGNMENT)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#7D6B70] hover:text-[#5B1D30] whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{isAr ? 'إعادة ضبط' : 'Reset'}</span>
                  </button>
                </div>

                {showAdjustPanel && (
                  <div className="space-y-3 pt-2 border-t border-[#F4E9EC] text-xs">
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] text-[#6E6165]">
                        <span>{isAr ? 'الموضع الرأسي' : 'Vertical Position'}</span>
                        <span className="tabular-nums">{Math.round(alignment.offsetY * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={-25}
                        max={25}
                        value={Math.round(alignment.offsetY * 100)}
                        onChange={(e) =>
                          setAlignment((prev) => ({ ...prev, offsetY: Number(e.target.value) / 100 }))
                        }
                        className="w-full accent-[#5B1D30]"
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] text-[#6E6165]">
                        <span>{isAr ? 'حجم التغطية' : 'Contour Scale'}</span>
                        <span className="tabular-nums">{Math.round(alignment.scale * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={65}
                        max={145}
                        value={Math.round(alignment.scale * 100)}
                        onChange={(e) =>
                          setAlignment((prev) => ({ ...prev, scale: Number(e.target.value) / 100 }))
                        }
                        className="w-full accent-[#5B1D30]"
                      />
                    </div>

                    {config.mode === 'eyeshadow' && (
                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px] text-[#6E6165]">
                          <span>{isAr ? 'المسافة بين العينين' : 'Eye Spacing'}</span>
                          <span className="tabular-nums">
                            {Math.round(alignment.eyeSpacing * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={75}
                          max={130}
                          value={Math.round(alignment.eyeSpacing * 100)}
                          onChange={(e) =>
                            setAlignment((prev) => ({
                              ...prev,
                              eyeSpacing: Number(e.target.value) / 100,
                            }))
                          }
                          className="w-full accent-[#5B1D30]"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Bottom Add-to-Bag Bar */}
            <div className="pt-4 border-t border-[#EADDE0] space-y-3">
              <div className="flex items-center justify-between text-xs text-[#6E6165]">
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#B95B6E]" />
                  {isAr
                    ? 'معالجة الكاميرا محلية بالكامل على جهازك'
                    : 'Private on-device preview — camera feed is never uploaded'}
                </span>
              </div>

              <button
                type="button"
                disabled={product.stock <= 0}
                onClick={handleAddShadeToBag}
                className="w-full py-3.5 px-5 rounded-xl bg-[#5B1D30] text-white text-sm font-semibold hover:bg-[#3F1120] disabled:opacity-40 inline-flex items-center justify-center gap-2 transition-colors"
              >
                {addedFeedback ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>{isAr ? 'تمت الإضافة إلى الحقيبة' : 'Added to Bag'}</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="w-4 h-4" />
                    <span className="truncate">
                      {isAr
                        ? `أضف "${activeShade.nameAr}" — ${formatEGP(unitPrice, locale)}`
                        : `Add ${activeShade.variantLabel ?? activeShade.nameEn} — ${formatEGP(unitPrice, locale)}`}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
