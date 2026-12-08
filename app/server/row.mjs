// The compact row a game is listed and judged by. Shared by the server (stats) and the browser (a single game's review),
// so the rules and checkpoints in src/lib/roles.js read one game exactly as they read the list.
const at = (list, minute) => (list && list.length > minute ? list[minute] : null);
const mark = (g, minute, key) => (g.farm && g.farm[minute] && g.farm[minute][key] ? g.farm[minute][key][0] : null);   // the player's own count at a minute mark
/** Whose outer tower fell first in the player's lane: 'mine' (theirs fell first), 'enemy', or null. */
export const firstTower = (g) => { const [took, lost] = (g.lane && g.lane.tower) || [null, null]; return took === null && lost === null ? null : lost === null || (took !== null && took < lost) ? 'mine' : 'enemy'; };

export const rowOf = (g) => ({
  id: g.id, t: g.created, date: g.date, q: (g.queue || 'ranked') === 'normal' ? 'n' : 'r', c: g.champ, w: g.win ? 1 : 0, s: g.seconds, k: g.k, d: g.d, a: g.a, j: g.jcs, kp: g.kp,
  cw: g.vision.control_bought, vs: g.vision.per_min, od: g.dragons[0], ed: g.dragons[1], free: g.free_deaths, grubs: g.grubs_mine, fd: g.first_dragon,
  gap10: g.diff.length > 10 ? g.diff[10] : null, rival: g.rival, e15: g.deaths.filter((d) => d.minute < 15).length, vsc: g.vision.score, rvs: g.vision.rival_score,
  // version 3 of the analysis: all CS, the race with the lane opponent, early deaths by kind, and the lane's plates and towers
  cs: g.cs, csd10: at(g.cs_diff, 10), gd15: at(g.gold_diff, 15), gk: g.deaths.filter((d) => d.minute < 15 && d.jg).length, sd: g.deaths.filter((d) => d.minute < 15 && d.n === 1 && !d.jg).length,
  sk: g.lane ? g.lane.solo_kills : 0, pl: g.lane ? g.lane.plates : null, tw: firstTower(g),
  // version 4, habits: side, seconds dead, deaths to the opposing player, CS (and jungle CS) at the 10 and 20 minute marks,
  // wards after the first 90 seconds (first one, count before 10:00), Oracle Lens bought, share of the team's damage, and a
  // jungler's first gank, crabs and stolen camps
  side: g.side === 'red' ? 'r' : 'b', dead: g.dead ?? null, rk: g.rival ? g.deaths.filter((d) => d.by === g.rival).length : 0,
  c10: mark(g, 10, 'cs'), c20: mark(g, 20, 'cs'), j5: mark(g, 5, 'jcs'), j10: mark(g, 10, 'jcs'), j20: mark(g, 20, 'jcs'),
  w1: g.wards ? g.wards.first : null, we: g.wards ? g.wards.early : null, lens: g.wards ? (g.wards.lens === null ? 0 : 1) : null,
  dmg: g.share ? g.share[0] : null,
  fg: g.jg ? g.jg.first : null, crab: g.jg ? g.jg.crabs : null, ec: g.jg ? g.jg.enemy_camps : null,
});
