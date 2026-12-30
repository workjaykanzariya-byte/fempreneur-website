import React, { useState, useEffect, useRef } from 'react';
import { Crop, RotateCcw, RotateCw, Check, X, Upload } from 'lucide-react';

const ASPECT_PRESETS = [
  { label: 'Free', ratio: null },
  { label: '16:9', ratio: 16 / 9 },
  { label: '4:3', ratio: 4 / 3 },
  { label: '1:1', ratio: 1 },
  { label: '3:4', ratio: 3 / 4 },
];

export default function ImageCropModal({ file, queueLabel = '', uploading = false, onConfirm, onUseOriginal, onCancel }) {
  const [imgUrl, setImgUrl] = useState('');
  const [naturalSize, setNaturalSize] = useState({ w: 0, h: 0 });
  const [rotation, setRotation] = useState(0); // 0, 90, 180, 270
  const [aspect, setAspect] = useState(null);
  // Normalized crop rectangle [0..1] in rotated image space
  const [crop, setCrop] = useState({ x: 0.05, y: 0.05, w: 0.9, h: 0.9 });
  const containerRef = useRef(null);
  const dragRef = useRef(null);

  useEffect(() => {
    if (!file) return undefined;
    const url = URL.createObjectURL(file);
    setImgUrl(url);
    setRotation(0);
    setAspect(null);
    setCrop({ x: 0.05, y: 0.05, w: 0.9, h: 0.9 });
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const rotatedDims = rotation % 180 === 0
    ? { w: naturalSize.w, h: naturalSize.h }
    : { w: naturalSize.h, h: naturalSize.w };

  const applyAspect = (ratio) => {
    setAspect(ratio);
    if (!ratio || !rotatedDims.w || !rotatedDims.h) {
      setCrop({ x: 0.05, y: 0.05, w: 0.9, h: 0.9 });
      return;
    }
    const imgRatio = rotatedDims.w / rotatedDims.h;
    let w = 0.85;
    let h = (w * imgRatio) / ratio;
    if (h > 0.85) {
      h = 0.85;
      w = (h * ratio) / imgRatio;
    }
    setCrop({
      x: (1 - w) / 2,
      y: (1 - h) / 2,
      w,
      h,
    });
  };

  const startDrag = (mode, e) => {
    e.preventDefault();
    e.stopPropagation();
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || !rect.width || !rect.height) return;
    dragRef.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      startCrop: { ...crop },
      boxW: rect.width,
      boxH: rect.height,
    };
  };

  useEffect(() => {
    const onMove = (e) => {
      const d = dragRef.current;
      if (!d) return;
      const dx = (e.clientX - d.startX) / d.boxW;
      const dy = (e.clientY - d.startY) / d.boxH;
      const sc = d.startCrop;
      const minSize = 0.1;

      if (d.mode === 'move') {
        const nx = Math.min(Math.max(0, sc.x + dx), 1 - sc.w);
        const ny = Math.min(Math.max(0, sc.y + dy), 1 - sc.h);
        setCrop({ x: nx, y: ny, w: sc.w, h: sc.h });
        return;
      }

      let nx = sc.x;
      let ny = sc.y;
      let nw = sc.w;
      let nh = sc.h;

      if (d.mode.includes('e')) nw = Math.min(1 - sc.x, Math.max(minSize, sc.w + dx));
      if (d.mode.includes('s')) nh = Math.min(1 - sc.y, Math.max(minSize, sc.h + dy));
      if (d.mode.includes('w')) {
        const maxLeft = sc.x + sc.w - minSize;
        nx = Math.min(maxLeft, Math.max(0, sc.x + dx));
        nw = sc.w - (nx - sc.x);
      }
      if (d.mode.includes('n')) {
        const maxTop = sc.y + sc.h - minSize;
        ny = Math.min(maxTop, Math.max(0, sc.y + dy));
        nh = sc.h - (ny - sc.y);
      }

      if (aspect && rotatedDims.w && rotatedDims.h) {
        const imgRatio = rotatedDims.w / rotatedDims.h;
        nh = (nw * imgRatio) / aspect;
        if (ny + nh > 1) {
          nh = 1 - ny;
          nw = (nh * aspect) / imgRatio;
        }
      }

      setCrop({ x: nx, y: ny, w: nw, h: nh });
    };

    const onUp = () => {
      dragRef.current = null;
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [aspect, rotatedDims.w, rotatedDims.h]);

  const handleConfirmCrop = async () => {
    if (!imgUrl || !naturalSize.w) return;
    const img = new Image();
    img.src = imgUrl;
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = reject;
    });

    // 1. Draw rotated source image onto temp canvas
    const rotCanvas = document.createElement('canvas');
    rotCanvas.width = rotatedDims.w;
    rotCanvas.height = rotatedDims.h;
    const rCtx = rotCanvas.getContext('2d');
    rCtx.translate(rotCanvas.width / 2, rotCanvas.height / 2);
    rCtx.rotate((rotation * Math.PI) / 180);
    rCtx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);

    // 2. Extract cropped region
    const sx = Math.round(crop.x * rotCanvas.width);
    const sy = Math.round(crop.y * rotCanvas.height);
    const sw = Math.max(1, Math.round(crop.w * rotCanvas.width));
    const sh = Math.max(1, Math.round(crop.h * rotCanvas.height));

    const outCanvas = document.createElement('canvas');
    outCanvas.width = sw;
    outCanvas.height = sh;
    const oCtx = outCanvas.getContext('2d');
    oCtx.drawImage(rotCanvas, sx, sy, sw, sh, 0, 0, sw, sh);

    const outType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
    const blob = await new Promise((resolve) => outCanvas.toBlob(resolve, outType, 0.92));
    if (!blob) return;

    const ext = outType === 'image/png' ? '.png' : '.jpg';
    const baseName = (file.name || 'image').replace(/\.[^.]+$/, '');
    const croppedFile = new File([blob], `${baseName}-cropped${ext}`, { type: outType });
    onConfirm(croppedFile);
  };

  if (!file) return null;

  return (
    <div
      className="fem-modal-backdrop"
      style={{ zIndex: 1200 }}
      onClick={onCancel}
    >
      <div
        className="fem-modal-box"
        style={{ maxWidth: '680px', width: '94%', padding: '20px', display: 'grid', gap: '14px' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Crop size={18} color="#6A1B9A" />
            <h3 style={{ margin: 0, fontWeight: 800, fontSize: '1.05rem' }}>
              Crop &amp; Adjust Image {queueLabel}
            </h3>
          </div>
          <button type="button" onClick={onCancel} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#6B7280' }}>
            <X size={18} />
          </button>
        </div>

        {/* Aspect Ratio & Rotate Controls */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
            <span style={{ fontSize: '0.76rem', fontWeight: 700, color: '#4B5563' }}>Ratio:</span>
            {ASPECT_PRESETS.map((p) => {
              const active = aspect === p.ratio;
              return (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => applyAspect(p.ratio)}
                  style={{
                    padding: '4px 10px',
                    borderRadius: '999px',
                    border: active ? '1px solid #6A1B9A' : '1px solid #D1D5DB',
                    background: active ? '#6A1B9A' : '#FFFFFF',
                    color: active ? '#FFFFFF' : '#374151',
                    fontSize: '0.76rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
          <div style={{ display: 'flex', gap: '6px' }}>
            <button
              type="button"
              onClick={() => setRotation((r) => (r + 270) % 360)}
              style={{ padding: '5px 10px', borderRadius: '8px', border: '1px solid #D1D5DB', background: '#FFFFFF', fontSize: '0.76rem', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}
            >
              <RotateCcw size={13} /> Left
            </button>
            <button
              type="button"
              onClick={() => setRotation((r) => (r + 90) % 360)}
              style={{ padding: '5px 10px', borderRadius: '8px', border: '1px solid #D1D5DB', background: '#FFFFFF', fontSize: '0.76rem', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}
            >
              <RotateCw size={13} /> Right
            </button>
          </div>
        </div>

        {/* Interactive Crop Stage */}
        <div style={{ background: '#0F172A', borderRadius: '12px', padding: '12px', display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '280px', maxHeight: '420px', overflow: 'hidden' }}>
          {imgUrl && (
            <div
              ref={containerRef}
              style={{
                position: 'relative',
                display: 'inline-block',
                maxWidth: '100%',
                maxHeight: '380px',
                userSelect: 'none',
                touchAction: 'none',
              }}
            >
              <img
                src={imgUrl}
                alt="Crop preview"
                onLoad={(e) => setNaturalSize({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
                style={{
                  maxWidth: '100%',
                  maxHeight: '380px',
                  display: 'block',
                  transform: `rotate(${rotation}deg)`,
                  pointerEvents: 'none',
                }}
              />
              {/* Darkened overlay outside crop */}
              <div
                onPointerDown={(e) => startDrag('move', e)}
                style={{
                  position: 'absolute',
                  left: `${crop.x * 100}%`,
                  top: `${crop.y * 100}%`,
                  width: `${crop.w * 100}%`,
                  height: `${crop.h * 100}%`,
                  border: '2px solid #FFFFFF',
                  boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.58)',
                  cursor: 'move',
                  boxSizing: 'border-box',
                }}
              >
                {['nw', 'ne', 'sw', 'se'].map((handle) => (
                  <div
                    key={handle}
                    onPointerDown={(e) => startDrag(handle, e)}
                    style={{
                      position: 'absolute',
                      width: '12px',
                      height: '12px',
                      background: '#6A1B9A',
                      border: '2px solid #FFFFFF',
                      borderRadius: '3px',
                      top: handle.includes('n') ? '-6px' : undefined,
                      bottom: handle.includes('s') ? '-6px' : undefined,
                      left: handle.includes('w') ? '-6px' : undefined,
                      right: handle.includes('e') ? '-6px' : undefined,
                      cursor: `${handle}-resize`,
                    }}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.76rem', color: '#6B7280' }}>
            {rotatedDims.w ? `Output: ${Math.round(crop.w * rotatedDims.w)} × ${Math.round(crop.h * rotatedDims.h)} px` : ''}
          </span>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              disabled={uploading}
              onClick={onCancel}
              className="fem-btn fem-btn-outline"
              style={{ borderRadius: '999px', padding: '7px 14px', fontSize: '0.8rem' }}
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={uploading}
              onClick={() => onUseOriginal(file)}
              className="fem-btn fem-btn-outline"
              style={{ borderRadius: '999px', padding: '7px 14px', fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
            >
              <Upload size={13} /> Use Original
            </button>
            <button
              type="button"
              disabled={uploading}
              onClick={handleConfirmCrop}
              className="fem-btn fem-btn-gold"
              style={{ borderRadius: '999px', padding: '7px 16px', fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
            >
              <Check size={14} /> {uploading ? 'Uploading...' : 'Crop & Upload'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
