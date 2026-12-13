import React from 'react';
import { Download } from 'lucide-react';
import useAction from '../../hooks/useAction.js';
import { downloadTicket } from './downloadTicket.js';

export default function DownloadTicketButton({ booking, qrRef, iconOnly = false, disabled = false }) {
  const { busy, feedback, run } = useAction();
  const label = busy ? 'Preparing ticket…' : 'Download ticket';

  return (
    <>
      <button type="button" className={iconOnly ? 'button-icon booking-download-icon' : 'button button-accent booking-download-button'}
        aria-label={iconOnly ? label : undefined} title={iconOnly ? label : undefined}
        disabled={disabled || busy} aria-busy={busy}
        onClick={() => run(() => downloadTicket(booking, qrRef.current))}>
        <Download size={18} aria-hidden="true"/>
        {!iconOnly && label}
      </button>
      {feedback && <span className="booking-download-error" role="alert">{feedback.message}</span>}
    </>
  );
}
