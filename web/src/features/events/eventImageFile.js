const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export const EVENT_IMAGE_ACCEPT = IMAGE_TYPES.join(',');

export function eventImageError(file) {
  if (!IMAGE_TYPES.includes(file.type)) return 'Choose a JPG, PNG, or WebP image.';
  if (file.size > MAX_IMAGE_BYTES) return 'Choose an image that is 5 MB or smaller.';
  if (file.size === 0) return 'This image is empty. Choose another file.';
  return '';
}

export function encodeEventImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.slice(reader.result.indexOf(',') + 1));
    reader.onerror = () => reject(new Error('Couldn’t read the event image. Choose the file again.'));
    reader.readAsDataURL(file);
  });
}
