import React, { useId, useState } from 'react';
import useObjectUrl from '../../hooks/useObjectUrl.js';
import { EVENT_IMAGE_ACCEPT, eventImageError } from '../events/eventImageFile.js';
import { eventPhoto } from '../events/eventPhotography.js';
import EventImageCropDialog from './EventImageCropDialog.jsx';

export default function EventImageField({ draft, event, error, onChange }) {
  const inputId = useId();
  const { image } = draft;
  const savedCover = image === undefined && event?.imageKey;
  const [editor, setEditor] = useState(null);
  const preview = useObjectUrl(image?.file);
  const source = preview || eventPhoto(savedCover ? event : draft);

  function chooseImage({ currentTarget }) {
    const [file] = currentTarget.files;
    currentTarget.value = '';
    if (!file) return;
    const problem = eventImageError(file);
    onChange(image, problem);
    if (!problem) setEditor({ file, trigger: currentTarget });
  }

  function applyCrop(crop) {
    onChange(crop);
    setEditor(null);
  }

  return (
    <div className="event-image-field" role="group" aria-labelledby={`${inputId}-title`}>
      <img src={source} alt="Event image preview" className="event-image-preview"/>
      <div className="event-image-details">
        <span className="event-image-title" id={`${inputId}-title`}>Event image</span>
        <p id={`${inputId}-hint`}>Optional. JPG, PNG, or WebP up to 5 MB and 24 megapixels.</p>
        {image && <p className="event-image-name" role="status">Cropped cover ready: {image.file.name}</p>}
        {image === null && <p role="status">The default image will be used after saving.</p>}
        {error && <p className="input-feedback" role="alert" id={`${inputId}-error`}>{error}</p>}
        <div className="event-image-actions">
          <input id={inputId} className="sr-only" type="file" accept={EVENT_IMAGE_ACCEPT} onChange={chooseImage}
            aria-invalid={Boolean(error) || undefined} aria-describedby={`${inputId}-hint${error ? ` ${inputId}-error` : ''}`}/>
          <label className="event-image-picker" htmlFor={inputId}>{savedCover || image ? 'Replace image' : 'Upload image'}</label>
          {image && (
            <button className="button-secondary" type="button" onClick={(event) => setEditor({
              file: image.original, position: image.position, trigger: event.currentTarget,
            })}>Adjust crop</button>
          )}
          {event?.imageKey && image !== null && (
            <button className="button-danger" type="button" onClick={() => onChange(null)}>Remove image</button>
          )}
          {(image !== undefined || error) && (
            <button className="button-secondary" type="button" onClick={() => onChange(undefined)}>Reset image</button>
          )}
        </div>
      </div>
      {editor && <EventImageCropDialog editor={editor} onApply={applyCrop} onClose={() => setEditor(null)}/>}
    </div>
  );
}
