// Drawing only: an effect's `over`, a second sheet drawn on top of its own sheet, drawing for drawing (Neta's lightning on
// his Daiga). It has no timing or place of its own: it takes the first sheet's size, offset, angle and opacity, so the
// two can never drift apart, in the game or on the editor's FX page.
export function overSheet(effect) {
  if (!effect?.over) return null;
  const { scale, offset, angle, opacity } = effect.sprite;
  return { ...effect.over, ...Object.fromEntries(Object.entries({ scale, offset, angle, opacity }).filter(([, v]) => v !== undefined)) };
}
