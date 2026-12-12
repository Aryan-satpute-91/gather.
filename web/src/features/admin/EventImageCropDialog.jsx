import React, { useId, useLayoutEffect, useRef, useState } from 'react';
import useObjectUrl from '../../hooks/useObjectUrl.js';
import { DEFAULT_CROP, MAX_IMAGE_PIXELS, cropBounds, makeEventCover, panPosition } from './eventImageCrop.js';

export default function EventImageCropDialog({ editor, onApply, onClose }) {
  const dialog = useRef(null);
  const title = useRef(null);
  const image = useRef(null);
  const drag = useRef(null);
  const applying = useRef(false);
  const id = useId();
  const url = useObjectUrl(editor.file);
  const [dimensions, setDimensions] = useState(null);
  const [position, setPosition] = useState(editor.position ?? DEFAULT_CROP);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const bounds = dimensions ? cropBounds(dimensions, position) : null;

  useLayoutEffect(() => {
    const node = dialog.current;
    node.showModal();
    title.current.focus();
    return () => {
      node.close();
      editor.trigger?.focus({ preventScroll: true });
    };
  }, [editor]);

  function loadImage({ currentTarget }) {
    const width = currentTarget.naturalWidth;
    const height = currentTarget.naturalHeight;
    if (width * height > MAX_IMAGE_PIXELS) {
      setError('Choose an image that is 24 megapixels or smaller.');
      return;
    }
    setDimensions({ width, height });
  }

  function startPan(event) {
    if (!bounds || applying.current || !event.isPrimary || event.button !== 0) return;
    const frame = event.currentTarget;
    drag.current = {
      id: event.pointerId, x: event.clientX, y: event.clientY, position, bounds,
      sourcePixels: bounds.width / frame.getBoundingClientRect().width,
    };
    frame.setPointerCapture(event.pointerId);
  }

  function pan(event) {
    const gesture = drag.current;
    if (gesture?.id !== event.pointerId || applying.current) return;
    const { x, y, sourcePixels } = gesture;
    setPosition({
      ...gesture.position,
      horizontal: panPosition(gesture.position.horizontal, (event.clientX - x) * sourcePixels, gesture.bounds.travelX),
      vertical: panPosition(gesture.position.vertical, (event.clientY - y) * sourcePixels, gesture.bounds.travelY),
    });
  }

  function stopPan(event) {
    if (drag.current?.id === event.pointerId) drag.current = null;
  }

  async function applyCrop() {
    if (!bounds || applying.current) return;
    applying.current = true;
    setPending(true);
    setError('');
    try {
      const file = await makeEventCover(image.current, bounds, editor.file.name);
      onApply({ file, original: editor.file, position });
    } catch (problem) {
      setError(problem.message || 'The cover could not be cropped. Please try again.');
    } finally {
      applying.current = false;
      setPending(false);
    }
  }

  function updatePosition(field, value) {
    setPosition((current) => ({ ...current, [field]: value }));
  }

  return (
    <dialog className="image-crop-dialog" ref={dialog} aria-labelledby={`${id}-title`} aria-describedby={`${id}-help`}
      onCancel={(event) => { event.preventDefault(); if (!applying.current) onClose(); }}>
      <h2 id={`${id}-title`} ref={title} tabIndex={-1}>Crop event image</h2>
      <p id={`${id}-help`}>Drag to position the photo inside the 16:9 frame, or use the sliders.</p>
      <div className="image-crop-stage">
        <div className="image-crop-frame" onPointerDown={startPan} onPointerMove={pan}
          onPointerUp={stopPan} onPointerCancel={stopPan} onLostPointerCapture={stopPan}>
          {url && <img ref={image} src={url} alt="Crop preview" draggable={false} onLoad={loadImage}
            onError={() => setError('Choose a valid JPG, PNG, or WebP image.')}
            style={bounds ? {
              width: `${100 * dimensions.width / bounds.width}%`, height: `${100 * dimensions.height / bounds.height}%`,
              left: `${-100 * bounds.x / bounds.width}%`, top: `${-100 * bounds.y / bounds.height}%`,
            } : { visibility: 'hidden' }}/>}
        </div>
      </div>
      <fieldset className="image-crop-controls" disabled={!bounds || pending}>
        <label>Zoom <input type="range" min="1" max="3" step="0.01" value={position.zoom}
          aria-valuetext={`${Math.round(position.zoom * 100)}%`}
          onChange={(event) => updatePosition('zoom', event.target.valueAsNumber)}/></label>
        <label>Horizontal position <input type="range" min="0" max="100" step="any" value={position.horizontal}
          disabled={!bounds?.travelX} onChange={(event) => updatePosition('horizontal', event.target.valueAsNumber)}/></label>
        <label>Vertical position <input type="range" min="0" max="100" step="any" value={position.vertical}
          disabled={!bounds?.travelY} onChange={(event) => updatePosition('vertical', event.target.valueAsNumber)}/></label>
      </fieldset>
      {error && <p className="input-feedback" role="alert">{error}</p>}
      <div className="image-crop-actions">
        <button type="button" className="button-secondary" disabled={pending} onClick={onClose}>Cancel</button>
        <button type="button" className="button button-dark" disabled={!bounds || pending} onClick={applyCrop}>
          {pending ? 'Applying crop…' : 'Apply crop'}
        </button>
      </div>
    </dialog>
  );
}
