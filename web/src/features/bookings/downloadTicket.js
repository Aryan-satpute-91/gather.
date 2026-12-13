import { formatDate, formatPrice } from '../../shared/format.js';

const TITLE_FONT = '700 48px system-ui, sans-serif';
const DETAIL_FONT = '500 29px system-ui, sans-serif';
const DOWNLOAD_ERROR = 'Could not download the ticket. Please try again.';

function wrapText(context, value, maxWidth) {
  const lines = [];
  let line = '';
  for (const word of value.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (context.measureText(next).width <= maxWidth) {
      line = next;
      continue;
    }

    if (line) lines.push(line);
    line = '';
    for (const character of word) {
      if (line && context.measureText(line + character).width > maxWidth) {
        lines.push(line);
        line = '';
      }
      line += character;
    }
  }
  if (line) lines.push(line);
  return lines;
}

async function loadQr(svg) {
  const modules = svg?.viewBox.baseVal.width;
  if (!modules) throw new Error(DOWNLOAD_ERROR);

  const size = modules * 6;
  const copy = svg.cloneNode(true);
  copy.setAttribute('width', size);
  copy.setAttribute('height', size);
  const source = new XMLSerializer().serializeToString(copy);
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(source)}`;
  try {
    await image.decode();
  } catch {
    throw new Error(DOWNLOAD_ERROR);
  }
  return image;
}

export async function downloadTicket(booking, svg) {
  const qr = await loadQr(svg);
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context) throw new Error(DOWNLOAD_ERROR);

  const width = 1056;
  const padding = 56;
  const quietZone = 24;
  const stubSize = qr.width + quietZone * 2;
  const stubX = width - padding - stubSize;
  const contentWidth = width - padding * 2;
  const detailWidth = stubX - padding - 64;

  context.font = TITLE_FONT;
  const title = wrapText(context, booking.eventName, contentWidth);
  context.font = DETAIL_FONT;
  const ticketCount = `${booking.tickets} ${booking.tickets === 1 ? 'ticket' : 'tickets'}`;
  const details = [formatDate(booking.startsAt), booking.venue, `${ticketCount} · ${formatPrice(booking.totalPrice)}`]
    .flatMap((detail) => wrapText(context, detail, detailWidth));
  const bodyY = 138 + title.length * 58 + 28;
  const footerY = bodyY + Math.max(stubSize, details.length * 44) + 32;

  canvas.width = width;
  canvas.height = footerY + 126;
  context.textBaseline = 'top';
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#c9f642';
  context.fillRect(0, 0, width, 108);
  context.fillStyle = '#121216';
  context.font = '800 43px system-ui, sans-serif';
  context.fillText('gather.', padding, 30);
  context.font = '700 23px system-ui, sans-serif';
  context.textAlign = 'right';
  context.fillText('CONFIRMED TICKET', width - padding, 44);
  context.textAlign = 'left';

  context.font = TITLE_FONT;
  title.forEach((line, index) => context.fillText(line, padding, 138 + index * 58));
  context.font = DETAIL_FONT;
  details.forEach((line, index) => context.fillText(line, padding, bodyY + 18 + index * 44));
  context.strokeStyle = '#b2b2ba';
  context.setLineDash([6, 8]);
  context.beginPath();
  context.moveTo(stubX - 24, bodyY);
  context.lineTo(stubX - 24, footerY - 24);
  context.moveTo(padding, footerY);
  context.lineTo(width - padding, footerY);
  context.stroke();
  context.drawImage(qr, stubX + quietZone, bodyY + quietZone);

  context.font = '600 19px system-ui, sans-serif';
  context.fillText('Booking reference', padding, footerY + 24);
  context.font = '24px monospace';
  context.fillText(booking.id, padding, footerY + 53, contentWidth);

  const file = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!file) throw new Error(DOWNLOAD_ERROR);
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = `gather-ticket-${booking.id}.png`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
