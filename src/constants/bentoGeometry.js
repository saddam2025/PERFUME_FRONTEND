const BENTO = Object.freeze({
  width: 1000,
  height: 667,
  diagonalStartY: 0.55 * 667,
  diagonalEndX: 0.72 * 1000,
  gap: 36,
  diagonalRadius: 15,
  outerRadius: 30,
});

const TEXT_CARD = Object.freeze({
  right: 568,
  corner: 28,
  height: 234,
});

const diagonalLength = Math.hypot(BENTO.width - BENTO.diagonalEndX, BENTO.height - BENTO.diagonalStartY);
const diagonalNormal = {
  x: (BENTO.height - BENTO.diagonalStartY) / diagonalLength,
  y: (BENTO.width - BENTO.diagonalEndX) / diagonalLength,
};
const halfGap = BENTO.gap / 2;

// These two parallel offsets create the white gap as a real part of the mask.
const IMAGE_WINDOW_EDGE = Object.freeze({
  rightY: BENTO.diagonalStartY - halfGap * diagonalNormal.y,
  bottomX: BENTO.diagonalEndX - halfGap * diagonalNormal.x,
});
const DIAGONAL_WINDOW_EDGE = Object.freeze({
  rightY: BENTO.diagonalStartY + halfGap * diagonalNormal.y,
  bottomX: BENTO.diagonalEndX + halfGap * diagonalNormal.x,
});

const n = (value) => Number(value.toFixed(4));
const p = (x, y) => `${n(x)} ${n(y)}`;

// The image-window path contains a second, nested subpath for the accepted
// concave text-card footprint. Under even-odd fill this remains white in the
// final mask while the surrounding image window is transparent.
export const BENTO_IMAGE_WINDOW_PATH = `M${p(28, 0)} H${n(BENTO.width - 28)} Q${p(BENTO.width, 0)} ${p(BENTO.width, 28)} V${n(IMAGE_WINDOW_EDGE.rightY - BENTO.diagonalRadius)} Q${p(BENTO.width, IMAGE_WINDOW_EDGE.rightY)} ${p(BENTO.width - BENTO.diagonalRadius, IMAGE_WINDOW_EDGE.rightY + BENTO.diagonalRadius)} L${p(IMAGE_WINDOW_EDGE.bottomX + BENTO.diagonalRadius, BENTO.height - BENTO.diagonalRadius)} Q${p(IMAGE_WINDOW_EDGE.bottomX, BENTO.height)} ${p(IMAGE_WINDOW_EDGE.bottomX - BENTO.diagonalRadius, BENTO.height)} H28 Q${p(0, BENTO.height)} ${p(0, BENTO.height - 28)} V28 Q${p(0, 0)} ${p(28, 0)} Z M0 0H${TEXT_CARD.right - TEXT_CARD.corner}Q${TEXT_CARD.right} 0 ${TEXT_CARD.right} ${TEXT_CARD.corner}V128Q${TEXT_CARD.right} 156 ${TEXT_CARD.right - TEXT_CARD.corner} 156H${TEXT_CARD.right - 2 * TEXT_CARD.corner}Q${TEXT_CARD.right - 3 * TEXT_CARD.corner} 156 ${TEXT_CARD.right - 3 * TEXT_CARD.corner} 184V206Q${TEXT_CARD.right - 3 * TEXT_CARD.corner} ${TEXT_CARD.height} ${TEXT_CARD.right - 4 * TEXT_CARD.corner} ${TEXT_CARD.height}H28Q0 ${TEXT_CARD.height} 0 206Z`;

// Second image window: a photograph-filled diagonal corner, offset by half of
// the shared gap and rounded at its two diagonal ends and outer corner.
export const BENTO_DIAGONAL_WINDOW_PATH = `M${BENTO.width} ${n(DIAGONAL_WINDOW_EDGE.rightY - BENTO.diagonalRadius)} Q${p(BENTO.width, DIAGONAL_WINDOW_EDGE.rightY)} ${p(BENTO.width - BENTO.diagonalRadius, DIAGONAL_WINDOW_EDGE.rightY + BENTO.diagonalRadius)} L${p(DIAGONAL_WINDOW_EDGE.bottomX + BENTO.diagonalRadius, BENTO.height - BENTO.diagonalRadius)} Q${p(DIAGONAL_WINDOW_EDGE.bottomX, BENTO.height)} ${p(DIAGONAL_WINDOW_EDGE.bottomX - BENTO.diagonalRadius, BENTO.height)} H${n(BENTO.width - BENTO.outerRadius)} Q${p(BENTO.width, BENTO.height)} ${p(BENTO.width, BENTO.height - BENTO.outerRadius)} Z`;

// A single white mask: full outer area minus the two photo windows above.
export const BENTO_WHITE_MASK_PATH = `M0 0H${BENTO.width}V${BENTO.height}H0Z ${BENTO_IMAGE_WINDOW_PATH} ${BENTO_DIAGONAL_WINDOW_PATH}`;
