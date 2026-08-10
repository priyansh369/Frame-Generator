import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createFrameBlob, drawFrameToCanvas } from './lib/render';
import {
  convertHeicIfNeeded,
  detectFileKind,
  loadSourceImage,
  parseJpegOrientation,
} from './lib/source';

const DEFAULT_CAPTION = 'Made it to HH Goa 2026 🌴⚡ #FrameInGoa';
const EXPORT_SIZE = 2000;
const PREVIEW_SIZE = 1024;
const ZOOM_MIN = 1;
const ZOOM_MAX = 1.75;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function createInitialTransform(source, frameSize) {
  const photoBox = frameSize * 0.68;
  const baseScale = Math.max(photoBox / source.width, photoBox / source.height);
  return {
    zoom: 1,
    offsetX: 0,
    offsetY: 0,
    baseScale,
  };
}

function App() {
  const fileInputRef = useRef(null);
  const previewCanvasRef = useRef(null);
  const dragStateRef = useRef(null);
  const sourceRef = useRef(null);

  const [caption, setCaption] = useState(DEFAULT_CAPTION);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [source, setSource] = useState(null);
  const [transform, setTransform] = useState({
    zoom: 1,
    offsetX: 0,
    offsetY: 0,
    baseScale: 1,
  });
  const [ready, setReady] = useState(false);
  const [exporting, setExporting] = useState(false);

  const hasImage = Boolean(source);
  const shareHint = useMemo(() => {
    if (!hasImage) return 'JPG, PNG, HEIC';
    if (typeof navigator !== 'undefined' && 'share' in navigator) return 'Share sheet supported on compatible phones';
    return 'X fallback uses the web intent';
  }, [hasImage]);

  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas || !source) {
      setReady(false);
      return undefined;
    }
    const context = canvas.getContext('2d');
    if (!context) return undefined;
    drawFrameToCanvas(context, source, transform, PREVIEW_SIZE);
    setReady(true);
    return undefined;
  }, [source, transform]);

  function resetState() {
    setSource(null);
    setTransform({
      zoom: 1,
      offsetX: 0,
      offsetY: 0,
      baseScale: 1,
    });
    setReady(false);
    setError('');
    setBusy('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  function getOffsetBounds(sourceCanvas, current, size) {
    const photoBox = size * 0.68;
    const baseScale =
      current.baseScale || Math.max(photoBox / sourceCanvas.width, photoBox / sourceCanvas.height);
    const drawWidth = sourceCanvas.width * baseScale * current.zoom;
    const drawHeight = sourceCanvas.height * baseScale * current.zoom;
    return {
      maxX: Math.max(0, (drawWidth - photoBox) / 2),
      maxY: Math.max(0, (drawHeight - photoBox) / 2),
    };
  }

  function updateTransform(partial) {
    setTransform((current) => {
      const next = { ...current, ...partial };
      if (!sourceRef.current) return next;
      const bounds = getOffsetBounds(sourceRef.current, next, PREVIEW_SIZE);
      next.zoom = clamp(next.zoom, ZOOM_MIN, ZOOM_MAX);
      next.offsetX = clamp(next.offsetX, -bounds.maxX, bounds.maxX);
      next.offsetY = clamp(next.offsetY, -bounds.maxY, bounds.maxY);
      return next;
    });
  }

  function applyOrientationTransform(ctx, orientation, width, height) {
    switch (orientation) {
      case 2:
        ctx.translate(width, 0);
        ctx.scale(-1, 1);
        break;
      case 3:
        ctx.translate(width, height);
        ctx.rotate(Math.PI);
        break;
      case 4:
        ctx.translate(0, height);
        ctx.scale(1, -1);
        break;
      case 5:
        ctx.rotate(0.5 * Math.PI);
        ctx.scale(1, -1);
        break;
      case 6:
        ctx.rotate(0.5 * Math.PI);
        ctx.translate(0, -height);
        break;
      case 7:
        ctx.rotate(0.5 * Math.PI);
        ctx.translate(width, -height);
        ctx.scale(-1, 1);
        break;
      case 8:
        ctx.rotate(-0.5 * Math.PI);
        ctx.translate(-width, 0);
        break;
      default:
        break;
    }
  }

  function normalizeCanvas(image, orientation, canvas) {
    const swap = orientation === 5 || orientation === 6 || orientation === 7 || orientation === 8;
    const width = swap ? image.height : image.width;
    const height = swap ? image.width : image.height;
    const limit = 5000;
    const scale = Math.min(1, limit / Math.max(width, height));
    const targetWidth = Math.max(1, Math.round(width * scale));
    const targetHeight = Math.max(1, Math.round(height * scale));

    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas rendering is not available in this browser.');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.save();
    applyOrientationTransform(ctx, orientation, targetWidth, targetHeight);
    ctx.drawImage(image, 0, 0, image.width, image.height, 0, 0, targetWidth, targetHeight);
    ctx.restore();
    return canvas;
  }

  async function prepareImage(file) {
    setError('');
    setBusy(file.type.includes('heic') ? 'Converting HEIC...' : 'Preparing frame...');

    let workingFile = file;
    const kind = detectFileKind(file);
    if (kind === 'unsupported') {
      throw new Error('That file type is not supported. Please use JPG, PNG, or HEIC.');
    }

    if (kind === 'heic') {
      workingFile = await convertHeicIfNeeded(file);
    }

    const orientation = await parseJpegOrientation(workingFile).catch(() => 1);
    const image = await loadSourceImage(workingFile);

    const sourceCanvas = document.createElement('canvas');
    const normalized = normalizeCanvas(image, orientation, sourceCanvas);

    sourceRef.current = normalized;
    setSource(normalized);
    setTransform(createInitialTransform(normalized, PREVIEW_SIZE));
    setBusy('');
  }

  async function onSelectFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      await prepareImage(file);
    } catch (err) {
      resetState();
      setError(err instanceof Error ? err.message : 'We could not read that image.');
    }
  }

  async function exportImage() {
    if (!source) return null;
    setExporting(true);
    try {
      return await createFrameBlob(source, transform, EXPORT_SIZE);
    } finally {
      setExporting(false);
    }
  }

  async function downloadImage() {
    try {
      const blob = await exportImage();
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'hh-goa-2026-frame.png';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Download failed. Please try again.');
    }
  }

  async function shareToX() {
    if (!source) return;
    try {
      const blob = await exportImage();
      if (!blob) return;
      const file = new File([blob], 'hh-goa-2026-frame.png', { type: 'image/png' });
      const shareData = {
        text: caption,
        title: 'HH Goa 2026',
        files: [file],
      };

      if (navigator.canShare?.(shareData) && navigator.share) {
        await navigator.share(shareData);
        return;
      }

      const intentUrl = `https://x.com/intent/tweet?text=${encodeURIComponent(caption)}`;
      window.open(intentUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setError(err instanceof Error ? err.message : 'Sharing failed. Please try again.');
    }
  }

  function handlePointerDown(event) {
    if (!source || !previewCanvasRef.current) return;
    const canvas = previewCanvasRef.current;
    const rect = canvas.getBoundingClientRect();
    dragStateRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startOffsetX: transform.offsetX,
      startOffsetY: transform.offsetY,
      ratio: canvas.width / rect.width,
    };
    canvas.setPointerCapture?.(event.pointerId);
  }

  function handlePointerMove(event) {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== event.pointerId || !sourceRef.current) return;
    const dx = (event.clientX - drag.startX) * drag.ratio;
    const dy = (event.clientY - drag.startY) * drag.ratio;
    updateTransform({
      offsetX: drag.startOffsetX + dx,
      offsetY: drag.startOffsetY + dy,
    });
  }

  function finishDrag(event) {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragStateRef.current = null;
    previewCanvasRef.current?.releasePointerCapture?.(event.pointerId);
  }

  function handleZoomChange(event) {
    updateTransform({ zoom: Number(event.target.value) });
  }

  return (
    <main className="app-shell">
      <section className="hero">
        <div className="brand-row">
          <div className="mark">HH Goa</div>
          <div className="year-pill">2026</div>
        </div>
        <h1>Turn a photo into an HH Goa 2026 frame in seconds.</h1>
        <p className="lede">
          Upload once, adjust the crop if needed, then download a polished square graphic ready
          for your profile or a quick share.
        </p>
      </section>

      <section className="workbench">
        <div className="left-stack">
          <div className="section-block">
            <div className="section-header"><div className="section-number">01</div><div>Upload your photo</div></div>
            <label className="upload-cta" htmlFor="photo-upload">
              <span>Choose Photo</span>
              <small>JPG, PNG, HEIC</small>
              <input
                id="photo-upload"
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/heic,image/heif"
                onChange={onSelectFile}
              />
            </label>
            <div className="microcopy" style={{marginTop:12}}>
              <span>No login.</span>
              <span>No signup.</span>
              <span>{shareHint}</span>
            </div>
          </div>

          <div className="section-block">
            <div className="section-header"><div className="section-number">02</div><div>Your details</div></div>
            <div style={{marginTop:8}}>
              <input className="compact-field" placeholder="Your name" value={"Priyanka Bhandari"} readOnly />
            </div>
          </div>

          <div className="section-block">
            <div className="section-header"><div className="section-number">03</div><div>Choose your frame style</div></div>
            <div className="style-tiles" style={{marginTop:10}}>
              <div className="style-tile selected">Neon Coast</div>
              <div className="style-tile">Cyber Terminal</div>
              <div className="style-tile">Sunset Waves</div>
              <div className="style-tile">Tropical Grid</div>
            </div>
          </div>
        </div>
          <div className="frame-card">
          {!hasImage ? (
            <div className="empty-state">
              <div className="empty-art">
                <div className="sun" />
                <div className="photo-box" />
                <div className="wave" />
              </div>
              <div>
                <h2>Your frame preview will appear here.</h2>
                <p>
                  We build the HH Goa composition directly in your browser, so the image stays
                  private and the result appears fast.
                </p>
              </div>
            </div>
          ) : (
            <>
              <div className="preview-wrap">
                <div className="preview-circle">
                  <canvas
                    ref={previewCanvasRef}
                    className={`preview-canvas ${ready ? 'is-ready' : ''}`}
                    width={PREVIEW_SIZE}
                    height={PREVIEW_SIZE}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={finishDrag}
                    onPointerCancel={finishDrag}
                    onPointerLeave={finishDrag}
                    aria-label="Frame preview"
                  />
                </div>
                <div className="preview-hint">Drag to reposition • Zoom to frame</div>
                {busy ? <div className="busy-pill">{busy}</div> : null}
              </div>

              <div className="controls">
                <label className="control">
                  <span>Zoom</span>
                  <input
                    type="range"
                    min={ZOOM_MIN}
                    max={ZOOM_MAX}
                    step="0.01"
                    value={transform.zoom}
                    onChange={handleZoomChange}
                  />
                </label>

                <div className="action-row">
                  <button
                    type="button"
                    className="ghost"
                    onClick={() => updateTransform({ zoom: 1, offsetX: 0, offsetY: 0 })}
                  >
                    Reset
                  </button>
                  <button type="button" className="ghost" onClick={downloadImage} disabled={exporting}>
                    {exporting ? 'Preparing...' : 'Download PNG'}
                  </button>
                </div>

                <label className="control caption-control">
                  <span>Share caption</span>
                  <textarea
                    value={caption}
                    onChange={(event) => setCaption(event.target.value)}
                    rows={3}
                  />
                </label>

                <div className="action-row primary-actions">
                  <button type="button" className="primary" onClick={shareToX} disabled={exporting}>
                    Share to X
                  </button>
                  <button type="button" className="ghost" onClick={resetState} disabled={exporting}>
                    Create another
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {hasImage ? <p className="private-note">The original upload stays local in your browser.</p> : null}

        {error ? <div className="error-banner">{error}</div> : null}
      </section>
    </main>
  );
}

export default App;
