// The fixed-timestep loop: the simulation steps at exactly 60 Hz no matter the monitor's refresh rate.
// An accumulator collects real time; each 1/60 s of it runs one core step. Drawing happens once per
// display frame and is handed `alpha` (how far we are toward the next step) for optional interpolation.

/**
 * Smooths the time between screen frames before it goes into the accumulator. On a 60 Hz screen each frame is a
 * hair more or less than one game step apart, so the plain accumulator now and then ran no step on one frame and two
 * on the next: a hitch in everything that moves, the camera most of all. Here a gap within `near` (3%) of one step,
 * of half a step (120 Hz) or of two / three steps (a missed frame) counts as exactly that, and the difference is kept:
 * once it adds up to a whole step it is paid back in one go, so the game still runs at real time. Pure.
 */
export function createPacer(dt, near = 0.03) {
  let owed = 0;
  return (gap) => {
    let out = gap;
    for (const k of [0.5, 1, 2, 3]) if (Math.abs(gap - k * dt) <= near * k * dt) { out = k * dt; break; }
    owed += gap - out;
    if (owed >= dt) { owed -= dt; out += dt; } else if (owed <= -dt) { owed += dt; out = Math.max(0, out - dt); }
    return out;
  };
}

export function startLoop({ step, render, hz = 60, maxStepsPerFrame = 5, speed = () => 1 }) {
  const dt = 1000 / hz;
  let acc = 0;
  const pace = createPacer(dt);
  let last = performance.now();
  let raf = 0;
  let running = true;
  const stats = { fps: 0, sps: 0, stepMs: 0, drawMs: 0, drawMax: 0, _frames: 0, _steps: 0, _stepTime: 0, _drawTime: 0, _drawMax: 0, _since: last };

  function frame(now) {
    if (!running) return;
    // Clamp long pauses (tab hidden, breakpoint) so we never fast-forward through seconds of game.
    acc += pace(Math.min(now - last, 250)) * speed();
    last = now;
    let n = 0;
    while (acc >= dt - 0.001 && n < maxStepsPerFrame) { // (a hair of slack: paced time adds up to whole steps only to rounding)
      const t0 = performance.now();
      step();
      stats._stepTime += performance.now() - t0;
      acc = Math.max(0, acc - dt);
      n++;
    }
    if (n === maxStepsPerFrame) acc = 0; // too slow to keep up: drop time instead of spiralling
    stats._steps += n;
    stats._frames++;
    const d0 = performance.now();
    render(acc / dt);
    const dd = performance.now() - d0;
    stats._drawTime += dd;
    if (dd > stats._drawMax) stats._drawMax = dd;
    if (now - stats._since >= 500) {
      const s = (now - stats._since) / 1000;
      stats.fps = Math.round(stats._frames / s);
      stats.sps = Math.round(stats._steps / s);
      stats.stepMs = stats._steps ? stats._stepTime / stats._steps : 0;
      stats.drawMs = stats._frames ? stats._drawTime / stats._frames : 0; // average time to draw a frame
      stats.drawMax = stats._drawMax; // slowest frame drawn in the last half second
      stats._frames = stats._steps = stats._stepTime = stats._drawTime = stats._drawMax = 0;
      stats._since = now;
    }
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
  return {
    stats,
    stop() { running = false; cancelAnimationFrame(raf); },
  };
}
