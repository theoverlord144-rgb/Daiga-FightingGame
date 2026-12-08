// Stage select (after character select, owner Nov 27): the highlighted stage plays behind the menu, drifting like the
// title screen. Left/right: stage · confirm: fight · back: character select, picks kept. Drawing only: the stage never
// changes the rules. Under the stage is the song for the fight (Jay, Dec 7): up/down moves between the two rows,
// left/right changes the row; the highlighted song plays while you choose.
import { createStageRenderer } from '../../render/stage-renderer.js';
import { title, hint, FONT, INK, DIM, GOLD } from './common.js';

export function createStageSelectScreen(app, { mode = 'versus', picks, stageId = null }) {
  const { ctx, W, H } = app;
  const stages = app.stages;
  let cursor = Math.max(0, stages.findIndex((s) => s.id === (stageId ?? app.stage.id)));
  const made = {}; // a stage renderer per stage, made the first time it is shown
  const bgOf = (s) => (made[s.id] ??= createStageRenderer(s, W, H, H - 70, app.battle.stage.halfWidth));
  const songs = app.music?.battle ?? []; // no music player (a test, a tool): no song row
  let song = Math.max(0, songs.findIndex((s) => s.id === app.song));
  let row = 0; // 0 = stage, 1 = song
  let t = 0;
  let wait = -1; // frames after confirming, before the fight
  // With one controller (Versus CPU, Training) only Player 1's choices count; in Versus either player may choose.
  const menus = (menu) => (mode === 'versus' ? menu : [menu[0]]);

  return {
    help: '',
    get menuSounds() { return wait < 0 && (songs.length ? 'udlr' : 'lr'); },
    step(menu) {
      t++;
      if (wait >= 0) {
        if (++wait >= 20) {
          const stage = stages[cursor];
          const pick = songs.length ? { song: songs[song].id } : {};
          if (mode === 'training') app.go('training', { picks, stage, ...pick });
          else app.go('versus', { mode, picks, stage, ...pick });
        }
        return;
      }
      for (const m of menus(menu)) {
        if (m.back) { app.go('select', { mode, last: picks }); return; }
        if (songs.length && (m.up || m.down)) row = 1 - row;
        const step = m.left ? -1 : m.right ? 1 : 0;
        if (step && row === 0) cursor = (cursor + stages.length + step) % stages.length;
        if (step && row === 1) { song = (song + songs.length + step) % songs.length; app.music.play(songs[song].id); }
        if (m.confirm || m.buttons.H || m.buttons.S || (m.start && !m.escape)) { wait = 0; return; }
      }
    },
    draw() {
      const s = stages[cursor];
      bgOf(s).draw(ctx, { x: Math.sin(t / 300) * 260, y: 0 }, t);
      // A dark band behind the text, so it reads over any stage.
      const g = ctx.createLinearGradient(0, 0, 0, 250);
      g.addColorStop(0, 'rgba(8, 5, 12, 0.75)');
      g.addColorStop(1, 'rgba(8, 5, 12, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, 250);
      title(ctx, 'CHOOSE THE STAGE', W / 2, 58, 34);
      ctx.textAlign = 'center';
      ctx.font = `900 30px ${FONT}`;
      ctx.fillStyle = wait >= 0 ? GOLD : row === 0 ? INK : DIM;
      ctx.fillText(s.name.toUpperCase(), W / 2, 118);
      if (stages.length > 1) {
        ctx.font = `800 26px ${FONT}`;
        ctx.fillStyle = row === 0 ? GOLD : DIM;
        ctx.fillText('<', W / 2 - 230, 116);
        ctx.fillText('>', W / 2 + 230, 116);
      }
      ctx.font = `600 13px ${FONT}`;
      ctx.fillStyle = DIM;
      ctx.fillText(`${cursor + 1} / ${stages.length}`, W / 2, 142);
      if (songs.length) {
        ctx.font = `700 11px ${FONT}`;
        ctx.fillStyle = DIM;
        ctx.fillText('S O N G', W / 2, 172);
        ctx.font = `800 20px ${FONT}`;
        ctx.fillStyle = wait >= 0 ? GOLD : row === 1 ? INK : DIM;
        ctx.fillText(songs[song].name.toUpperCase(), W / 2, 196);
        if (songs.length > 1) {
          ctx.fillStyle = row === 1 ? GOLD : DIM;
          ctx.fillText('<', W / 2 - 230, 195);
          ctx.fillText('>', W / 2 + 230, 195);
          ctx.font = `600 12px ${FONT}`;
          ctx.fillStyle = DIM;
          ctx.fillText(`${song + 1} / ${songs.length}`, W / 2, 214);
        }
      }
      hint(ctx, W, H, 'Left/right: change · Up/down: stage or song · L (J) or Enter: fight · M (K) or Esc: back to character select');
    },
  };
}
