const spotlightInput = '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) and (not (prefers-reduced-transparency: reduce))';
let pointerMedia;

function trackSpotlight(event) {
  if (event.pointerType === 'touch' || document.documentElement.dataset.theme !== 'dark') return;
  pointerMedia ??= window.matchMedia(spotlightInput);
  if (!pointerMedia.matches) return;

  const card = event.currentTarget;
  const { left, top, width, height } = card.getBoundingClientRect();
  if (!width || !height) return;
  card.style.setProperty('--spotlight-x', `${(event.clientX - left) / width * 100}%`);
  card.style.setProperty('--spotlight-y', `${(event.clientY - top) / height * 100}%`);
}

export const cardSpotlightHandlers = { onPointerEnter: trackSpotlight, onPointerMove: trackSpotlight };
