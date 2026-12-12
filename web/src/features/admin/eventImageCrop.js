const COVER_WIDTH = 16;
const COVER_HEIGHT = 9;
const COVER_ASPECT = COVER_WIDTH / COVER_HEIGHT;
const MAX_COVER_WIDTH = 1280;

export const DEFAULT_CROP = { horizontal: 50, vertical: 50, zoom: 1 };
export const MAX_IMAGE_PIXELS = 24_000_000;

export function cropBounds(imageSize, position) {
  const width = Math.min(imageSize.width, imageSize.height * COVER_ASPECT) / position.zoom;
  const height = width / COVER_ASPECT;
  const travelX = Math.max(0, imageSize.width - width);
  const travelY = Math.max(0, imageSize.height - height);
  return {
    x: travelX * position.horizontal / 100,
    y: travelY * position.vertical / 100,
    width, height, travelX, travelY,
  };
}

export function panPosition(value, delta, travel) {
  return travel > 0 ? Math.max(0, Math.min(100, value - 100 * delta / travel)) : value;
}

export function makeEventCover(image, bounds, fileName) {
  const units = Math.max(1, Math.floor(Math.min(bounds.width, MAX_COVER_WIDTH) / COVER_WIDTH));
  const canvas = document.createElement('canvas');
  canvas.width = units * COVER_WIDTH;
  canvas.height = units * COVER_HEIGHT;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('The image editor is unavailable in this browser.');
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, bounds.x, bounds.y, bounds.width, bounds.height, 0, 0, canvas.width, canvas.height);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('The cover could not be cropped. Try again or choose another image.'));
        return;
      }
      const extension = blob.type === 'image/webp' ? '.webp' : '.png';
      const name = fileName.replace(/\.[^.]+$/, '');
      resolve(new File([blob], `${name}${extension}`, { type: blob.type }));
    }, 'image/webp', 0.88);
  });
}
