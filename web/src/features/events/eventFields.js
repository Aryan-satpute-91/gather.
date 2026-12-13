import { encodeEventImage } from './eventImageFile.js';

export const EVENT_CATEGORIES = ['concert', 'conference', 'sports', 'theatre', 'workshop'];
export const EMPTY_FILTERS = { q: '', name: '', venue: '', category: '', from: '', to: '', minPrice: '', maxPrice: '' };
const EMPTY_EVENT = { code: '', name: '', venue: '', category: 'concert', startsAt: '', price: '', seats: '' };

export function eventQuery(filters) {
  return new URLSearchParams(
    Object.entries(filters).filter(([, value]) => value.trim() !== ''),
  ).toString();
}

export function eventDraft(event) {
  if (!event) return { ...EMPTY_EVENT };
  const startsAt = new Date(event.startsAt);
  const time = startsAt.getTime();
  const localTime = Number.isFinite(time)
    ? new Date(time - startsAt.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
    : '';
  const { code, name, venue, category, price, seats } = event;
  return { code, name, venue, category, price, seats, startsAt: localTime };
}

export async function eventPayload(draft) {
  const startsAt = new Date(draft.startsAt);
  const price = Number(draft.price);
  const seats = Number(draft.seats);
  if (!Number.isFinite(startsAt.getTime())) throw new Error('Enter a valid event date and time.');
  if (draft.price === '' || !Number.isFinite(price) || price < 0) throw new Error('Enter a valid ticket price.');
  if (draft.seats === '' || !Number.isSafeInteger(seats) || seats < 0) {
    throw new Error('Available seats must be a whole number of zero or more.');
  }
  const { image, ...fields } = draft;
  const payload = { ...fields, startsAt: startsAt.toISOString(), price, seats };
  if (image !== undefined) payload.image = image === null ? null : await encodeEventImage(image.file);
  return payload;
}
