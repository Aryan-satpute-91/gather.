export const wrap = (value, length) => ((value % length) + length) % length;
// Each panel in the artwork sheet is 384 × 512 pixels.
const POSTER_RATIO = 3 / 4;
const ARC_SAMPLES_PER_CARD = 16;

function arcDepth(x, { halfWidth, radius, travel }) {
  if (travel === 0) return 0;
  const distance = Math.min(Math.abs(x), halfWidth);
  const rise = distance ** 2 / (radius + Math.sqrt(radius ** 2 - distance ** 2));
  return rise / travel;
}

function arcHeight(x, arc) {
  return arc.centerHeight + arc.heightRange * arcDepth(x, arc);
}

export function measureReel(stage) {
  const height = stage.clientHeight;
  const width = Math.min(stage.clientWidth, height * 7.5);
  const gap = Math.min(14, Math.max(6, width * 0.008));
  const outerHeight = height * 0.865;
  const centerHeight = Math.min(outerHeight * 0.53, (70 + width * 0.053) / POSTER_RATIO);
  const halfWidth = width / 2;
  const travel = Math.min(height * 0.15, halfWidth * 0.6);
  const radius = travel > 0 ? (halfWidth ** 2 + travel ** 2) / (2 * travel) : Infinity;
  const arc = { centerHeight, halfWidth, radius, travel, heightRange: outerHeight - centerHeight };

  // Sample the spacing once per resize. A taller part of the arc gets a
  // wider lane so its cards still fill the available space.
  const samples = [0];
  let x = 0;
  while (x <= halfWidth) {
    const step = (arcHeight(x, arc) * POSTER_RATIO + gap) / ARC_SAMPLES_PER_CARD;
    x += (arcHeight(x + step / 2, arc) * POSTER_RATIO + gap) / ARC_SAMPLES_PER_CARD;
    samples.push(x);
  }
  return { width, height, gap, pitch: centerHeight * POSTER_RATIO + gap, arc, samples };
}

function laneEdge(offset, { arc, samples }) {
  const step = Math.abs(offset) * ARC_SAMPLES_PER_CARD;
  const index = Math.min(Math.floor(step), samples.length - 2);
  const x = samples[index] + (samples[index + 1] - samples[index]) * (step - index);
  const depth = arcDepth(x, arc);
  return {
    x: Math.sign(offset) * x,
    y: arc.travel * (depth - 0.6),
    height: arc.centerHeight + arc.heightRange * depth,
  };
}

export function placeCards(cards, phase, layout) {
  const { width, height, gap } = layout;
  const count = cards.length;

  for (let index = 0; index < count; index += 1) {
    const card = cards[index];
    const offset = wrap(index - phase + count / 2, count) - count / 2;
    const leftEdge = laneEdge(offset - 0.5, layout);
    const rightEdge = laneEdge(offset + 0.5, layout);
    const left = leftEdge.x + gap / 2;
    const right = rightEdge.x - gap / 2;
    const visible = left < width / 2 && right > -width / 2;
    card.style.visibility = visible ? 'visible' : 'hidden';
    if (!visible) continue;

    const cardWidth = count === 1
      ? Math.min(width * 0.68, height * 0.725 * POSTER_RATIO)
      : right - left;
    const cardHeight = cardWidth / POSTER_RATIO;
    const center = count === 1 ? 0 : (left + right) / 2;
    const leftHeight = count === 1 ? cardHeight : leftEdge.height;
    const rightHeight = count === 1 ? cardHeight : rightEdge.height;
    const heightSum = leftHeight + rightHeight;
    const tilt = (leftHeight - rightHeight) / heightSum;
    const verticalScale = 2 * leftHeight * rightHeight / (heightSum * cardHeight);

    // Both sides of a gap share the same height and vertical position. Apply
    // the perspective weights so those edges follow the arc as the reel moves.
    const leftY = count === 1 ? 0 : leftEdge.y * (1 - tilt);
    const rightY = count === 1 ? 0 : rightEdge.y * (1 + tilt);
    const verticalSlant = (rightY - leftY) / cardWidth;
    const verticalOffset = (leftY + rightY) / 2;
    const edgeFade = Math.max(0, Math.min(1, (Math.abs(center) / layout.arc.halfWidth - 0.5) * 2));
    const blur = Math.min(2.8, 1 + width / 850) * edgeFade ** 1.6;

    card.style.width = `${cardWidth}px`;
    card.style.height = `${cardHeight}px`;
    card.style.setProperty('--poster-radius', `${Math.min(24, cardWidth * 0.11)}px`);
    card.style.setProperty('--poster-blur', `${blur.toFixed(2)}px`);
    card.style.transform = `translateX(${center}px) translate(-50%, -50%)
      matrix3d(1,${verticalSlant},0,${2 * tilt / cardWidth}, 0,${verticalScale},0,0, 0,0,1,0, ${cardWidth * tilt / 2},${verticalOffset},0,1)`;
  }
}
