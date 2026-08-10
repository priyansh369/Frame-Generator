function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = clamp(r, 0, Math.min(w, h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawPhoto(ctx, source, transform, size) {
  const framePadding = size * 0.16;
  const frameSize = size - framePadding * 2;
  const frameX = framePadding;
  const frameY = size * 0.19;
  const baseScale = transform.baseScale || Math.max(frameSize / source.width, frameSize / source.height);
  const drawWidth = source.width * baseScale * transform.zoom;
  const drawHeight = source.height * baseScale * transform.zoom;
  const centerX = frameX + frameSize / 2 + transform.offsetX;
  const centerY = frameY + frameSize / 2 + transform.offsetY;
  const x = centerX - drawWidth / 2;
  const y = centerY - drawHeight / 2;

  ctx.save();
  drawRoundedRect(ctx, frameX, frameY, frameSize, frameSize, size * 0.03);
  ctx.clip();
  ctx.drawImage(source, x, y, drawWidth, drawHeight);
  ctx.restore();

  const frameGradient = ctx.createLinearGradient(frameX, frameY, frameX + frameSize, frameY + frameSize);
  frameGradient.addColorStop(0, 'rgba(247, 200, 97, 0.9)');
  frameGradient.addColorStop(0.5, 'rgba(255, 255, 255, 0.95)');
  frameGradient.addColorStop(1, 'rgba(67, 196, 183, 0.85)');

  ctx.save();
  ctx.lineWidth = size * 0.015;
  ctx.strokeStyle = frameGradient;
  drawRoundedRect(ctx, frameX, frameY, frameSize, frameSize, size * 0.03);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.lineWidth = size * 0.003;
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  drawRoundedRect(ctx, frameX + size * 0.012, frameY + size * 0.012, frameSize - size * 0.024, frameSize - size * 0.024, size * 0.024);
  ctx.stroke();
  ctx.restore();
}

function drawBackground(ctx, size) {
  const gradient = ctx.createLinearGradient(0, 0, size, size);
  gradient.addColorStop(0, '#06131b');
  gradient.addColorStop(0.5, '#0d2030');
  gradient.addColorStop(1, '#091922');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);

  const glow = ctx.createRadialGradient(size * 0.74, size * 0.24, size * 0.05, size * 0.74, size * 0.24, size * 0.52);
  glow.addColorStop(0, 'rgba(255, 180, 86, 0.28)');
  glow.addColorStop(1, 'rgba(255, 180, 86, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = size * 0.0025;
  for (let i = 0; i < 10; i += 1) {
    const y = size * (0.18 + i * 0.07);
    ctx.beginPath();
    ctx.moveTo(size * 0.08, y);
    ctx.lineTo(size * 0.92, y - size * 0.025);
    ctx.stroke();
  }
  ctx.restore();

  ctx.save();
  ctx.fillStyle = 'rgba(90, 223, 206, 0.08)';
  ctx.beginPath();
  ctx.arc(size * 0.2, size * 0.18, size * 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(247, 200, 97, 0.08)';
  ctx.beginPath();
  ctx.arc(size * 0.82, size * 0.86, size * 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawDecorations(ctx, size) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = size * 0.004;
  ctx.setLineDash([size * 0.015, size * 0.02]);
  ctx.beginPath();
  ctx.arc(size * 0.5, size * 0.53, size * 0.39, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  ctx.save();
  ctx.fillStyle = 'rgba(247, 200, 97, 0.9)';
  for (let i = 0; i < 6; i += 1) {
    const x = size * (0.19 + i * 0.08);
    const y = size * 0.12;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + size * 0.02, y - size * 0.03);
    ctx.lineTo(x + size * 0.04, y);
    ctx.lineTo(x + size * 0.02, y + size * 0.03);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  ctx.save();
  ctx.translate(size * 0.13, size * 0.82);
  ctx.strokeStyle = 'rgba(90, 223, 206, 0.28)';
  ctx.lineWidth = size * 0.003;
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(size * 0.06, -size * 0.05 - i * size * 0.015, size * 0.14, -size * 0.01 - i * size * 0.015);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBranding(ctx, size) {
  const left = size * 0.1;
  const top = size * 0.08;

  ctx.save();
  ctx.fillStyle = '#f6f2e9';
  ctx.font = `800 ${size * 0.08}px "Trebuchet MS", "Segoe UI", sans-serif`;
  ctx.fillText('HH GOA', left, top + size * 0.025);

  ctx.fillStyle = 'rgba(246, 242, 233, 0.7)';
  ctx.font = `700 ${size * 0.022}px "Trebuchet MS", "Segoe UI", sans-serif`;
  ctx.fillText('Hackathon House', left, top + size * 0.075);

  ctx.fillStyle = '#06131b';
  ctx.beginPath();
  drawRoundedRect(ctx, size * 0.79, size * 0.07, size * 0.11, size * 0.054, size * 0.02);
  ctx.fill();
  ctx.fillStyle = '#f7c861';
  ctx.font = `800 ${size * 0.026}px "Trebuchet MS", "Segoe UI", sans-serif`;
  ctx.fillText('2026', size * 0.818, size * 0.105);

  ctx.fillStyle = '#f6f2e9';
  ctx.font = `700 ${size * 0.024}px "Trebuchet MS", "Segoe UI", sans-serif`;
  ctx.fillText('Frame in Goa', left, size * 0.92);
  ctx.restore();
}

function drawFooter(ctx, size) {
  ctx.save();
  ctx.fillStyle = 'rgba(6, 19, 27, 0.52)';
  ctx.beginPath();
  drawRoundedRect(ctx, size * 0.12, size * 0.86, size * 0.76, size * 0.065, size * 0.03);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = size * 0.003;
  ctx.stroke();

  ctx.fillStyle = 'rgba(246,242,233,0.86)';
  ctx.font = `700 ${size * 0.022}px "Trebuchet MS", "Segoe UI", sans-serif`;
  ctx.fillText('#FrameInGoa', size * 0.157, size * 0.902);
  ctx.fillStyle = 'rgba(246,242,233,0.58)';
  ctx.fillText('Upload. Frame. Share.', size * 0.64, size * 0.902);
  ctx.restore();
}

export function drawFrameToCanvas(ctx, source, transform, size) {
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.clearRect(0, 0, size, size);
  drawBackground(ctx, size);
  drawDecorations(ctx, size);
  drawPhoto(ctx, source, transform, size);
  drawBranding(ctx, size);
  drawFooter(ctx, size);
  ctx.restore();
}

export async function createFrameBlob(source, transform, size) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas rendering failed in this browser.');
  drawFrameToCanvas(ctx, source, transform, size);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('Could not create the final image. Please try again.'));
        return;
      }
      resolve(blob);
    }, 'image/png');
  });
}
