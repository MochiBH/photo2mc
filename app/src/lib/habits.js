// Habits: patterns in how one player plays, read from their own games. Nothing here is general advice; each finding is
// shown only when that player's numbers say it. Everything is worked out in the browser from the saved stats
// (server/analysis.mjs, version 4) and the log of every game (`log` in the saved stats).
import { ROLE } from './roles.js';

const NAMES = { MonkeyKing: 'Wukong', Khazix: "Kha'Zix", Chogath: "Cho'Gath", KSante: "K'Sante", DrMundo: 'Dr. Mundo', TahmKench: 'Tahm Kench', Nunu: 'Nunu', JarvanIV: 'Jarvan IV', LeeSin: 'Lee Sin', MasterYi: 'Master Yi', MissFortune: 'Miss Fortune', TwistedFate: 'Twisted Fate', XinZhao: 'Xin Zhao', AurelionSol: 'Aurelion Sol', Belveth: "Bel'Veth", Kaisa: "Kai'Sa", KogMaw: "Kog'Maw", RekSai: "Rek'Sai", Velkoz: "Vel'Koz", Leblanc: 'LeBlanc', FiddleSticks: 'Fiddlesticks', Renata: 'Renata Glasc' };
const champ = (c) => NAMES[c] || c;
const rec = (l) => { const w = l.filter((g) => g.w).length; return w + '–' + (l.length - w); };
const rate = (l) => (l.length ? l.filter((g) => g.w).length / l.length : 0);
const avg = (xs) => { xs = xs.filter((x) => x != null); return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null; };
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const mmss = (minutes) => { const s = Math.round(minutes * 60); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const gold = (v) => Math.round(v).toLocaleString();
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);

const LANES = ['top_lane', 'mid_lane', 'bot_lane'];
export const GROUPS = [['die', 'How you die'], ['who', 'Who beats you'], ['when', 'When you play'], ['gold', 'Farm and gold'], ['see', 'Vision'], ['path', 'Your jungle']];

/* One death (a row of stats.deaths) put into exactly one kind, the first that fits. */
function kindOf(d, role) {
  const lane = LANES.includes(d[3]), credited = d[12] ?? d[7];
  if (d[13]) return 'dive';
  if (role !== 'jungle' && d[11] && d[2] < 15 && lane) return 'gank';
  if (role === 'jungle' && d[3] === 'enemy_jungle') return 'invade';
  if (d[12] === 1) return 'solo';
  if (d[6] === 0 && credited >= 2) return 'caught';
  if (d[7] > d[6] + 1) return 'outnumbered';
  return d[9] ? 'lost' : 'traded';
}
const KIND = {
  dive: ['Under their tower', 'Their tower was hitting you when you died.', 'When you fight near their tower, leave the moment your minions are gone. The tower turns on you as soon as you hit a champion under it.'],
  gank: ['Ganked in lane', 'Their jungler was part of it, in a lane, before 15:00.', 'Ward the river brush as you walk back to lane. If your wave is past the middle and you cannot see their jungler, back up.'],
  invade: ['In the enemy jungle', 'You died on their side of the jungle.', 'Go into their jungle only when you can see their jungler somewhere else, or when the lane next to it is pushed in and can follow you.'],
  solo: ['Killed by one enemy, alone', 'One enemy got the kill with no help.', null],
  caught: ['Caught alone by several', 'No teammate was near and more than one enemy was.', 'Look at the map before you cross the river. If you cannot see most of their team, stay on your side or walk with a teammate.'],
  outnumbered: ['Outnumbered in a fight', 'They had at least two more players there than you did.', 'Count heads before you walk in. If they have more people there, leave, even if a teammate is already fighting.'],
  lost: ['In a fight, and they lost nobody', 'Teammates were there, but no enemy died for it.', 'A fight is lost once two teammates are down. Leave then. Your death does not save it, and it costs the next objective.'],
  traded: ['In a fight where an enemy died too', 'These are the deaths that bought something.', null],
};
const SOLO_FIX = { jungle: 'Do not duel at half health or in their jungle. If their jungler or a laner turns on you alone, leave and take a camp instead.', support: 'A support rarely wins alone. Stay within reach of your ADC, and never walk to a ward on your own past the river.', top: 'When your opponent kills you alone, the next fight at the same items goes the same way. Farm near your tower until something changes.' };

/** Every finding for one set of games. `stats` is one role's saved stats; `log` is [[start, seconds, won, role, kind], ...]. */
export function habits(stats, log) {
  if (!stats || stats.games < 5) return [];
  const G = stats.list, D = stats.deaths || [], all = stats.groups.all, W = stats.groups.wins, L = stats.groups.losses, n = stats.games, role = stats.role, out = [];
  const add = (group, o) => out.push({ group, tone: 'bad', score: 0, ...o });
  const v4 = G.filter((g) => g.dead != null), has4 = v4.length >= Math.min(5, n);   // games analysed since the habits were added
  const them = ROLE[role] ? ROLE[role].player : 'opponent';

  /* ---------- how you die ---------- */
  const typed = D.filter((d) => d[12] != null);
  if (typed.length >= 10) {
    const tally = {}; typed.forEach((d) => { const k = kindOf(d, role); tally[k] = (tally[k] || 0) + 1; });
    const rows = Object.entries(tally).sort((a, b) => b[1] - a[1]).map(([k, c]) => ({ k, label: KIND[k][0], value: c, note: pct(c, typed.length) + '%', good: k === 'traded' }));
    const worst = rows.find((r) => r.k !== 'traded');
    const fix = worst ? (worst.k === 'solo' ? SOLO_FIX[role] : KIND[worst.k][2]) : null;
    add('die', { id: 'kinds', first: true, score: worst ? 1.5 + (worst.value / typed.length) * 5 : 0.5, title: worst ? `${rows[0] === worst ? 'Most often' : 'The one to fix'}: ${worst.label.toLowerCase()}` : 'Where your deaths go', big: worst ? worst.note : String(typed.length),
      unit: worst ? `of your ${typed.length} deaths. ${KIND[worst.k][1]}` : 'deaths on record', bars: rows, fix,
      detail: `Every death is put in one row, the first one from the top of this order that fits: under a tower, ${role === 'jungle' ? 'in the enemy jungle' : 'ganked'}, one enemy alone, caught alone, outnumbered, a lost fight, a fight that got a kill back.` });
  }
  const held = D.filter((d) => d[14] != null), rich = held.filter((d) => d[14] >= 1300);
  if (held.length >= 10 && rich.length >= Math.max(4, held.length * 0.1)) add('die', { id: 'unspent', score: 2.5 + (rich.length / held.length) * 6, title: 'You die with an item in your pocket', big: String(rich.length),
    unit: `of ${held.length} deaths came with 1,300 gold or more unspent`, detail: `On average you were holding ${gold(avg(rich.map((d) => d[14])))} gold in those. Gold you have not spent does nothing in the fight that kills you.`,
    fix: role === 'jungle' ? 'When you have 1,300 gold, finish the camp you are on and recall before the next fight, not after it.' : role === 'support' ? 'When you have 1,300 gold, recall with your ADC after the next wave, before the next fight.' : 'When you have 1,300 gold and your wave is pushed, recall before the next fight, not after it.' });
  const shut = D.filter((d) => d[15] > 0), shutGold = shut.reduce((a, d) => a + d[15], 0);
  if (shut.length >= 3 && shutGold / n >= 200) add('die', { id: 'shutdown', score: 1.5 + shutGold / n / 150, title: 'You hand your lead back in shutdowns', big: gold(shutGold),
    unit: `bonus gold paid to the enemy over ${plural(shut.length, 'death', 'deaths')} while you were ahead, in ${n} games`, detail: 'A shutdown is the extra gold for killing someone who is ahead. The further ahead you are, the more your next death is worth to them.',
    fix: 'When you are ahead, fight only with teammates near, and leave on low health instead of looking for one more kill.' });
  const deadShare = has4 && all.dead != null ? pct(all.dead, avg(G.map((g) => g.s))) : null;
  if (deadShare != null && deadShare >= 12) add('die', { id: 'dead', score: 1 + (deadShare - 12) * 0.4, title: 'You watch a lot of the game from the grey screen', big: mmss(all.dead / 60), unit: `dead a game, about ${deadShare}% of it`,
    detail: W.games && L.games && W.dead != null && L.dead != null ? `In wins it is ${mmss(W.dead / 60)}, in losses ${mmss(L.dead / 60)}. Every second of it is farm and fights your team has without you.` : 'Every second of it is farm and fights your team has without you.',
    fix: 'Late in the game one death can be a minute. After 25:00, do not walk anywhere your team cannot see.' });
  const hurt = all.killed || [0, 0, 0], hurtAll = hurt[0] + hurt[1] + hurt[2];
  if (hurtAll > 5000) {
    const magic = pct(hurt[1], hurtAll), phys = pct(hurt[0], hurtAll);
    if (magic >= 55) add('die', { id: 'hurt', score: 1.5 + (magic - 55) / 8, title: 'Magic damage is what kills you', big: magic + '%', unit: 'of the damage in the fights that killed you was magic',
      detail: `Physical was ${phys}%. Health alone does not stop it.`, fix: "Buy magic resist earlier than feels natural: Mercury's Treads, or your champion's magic resist item as the second or third buy." });
    else if (phys >= 65) add('die', { id: 'hurt', score: 1.5 + (phys - 65) / 8, title: 'Physical damage is what kills you', big: phys + '%', unit: 'of the damage in the fights that killed you was physical',
      detail: `Magic was ${magic}%.`, fix: 'Buy armor earlier than feels natural: Plated Steelcaps, or an armor item as the second buy.' });
  }

  /* ---------- who beats you ---------- */
  const killers = Object.entries(all.killers || {}).sort((a, b) => b[1] - a[1]).slice(0, 5);
  if (killers.length >= 3 && killers[0][1] >= 4) add('who', { id: 'killers', tone: 'info', score: 1, title: `${champ(killers[0][0])} has killed you ${killers[0][1]} times`, big: null, unit: `Who landed the kill, across your last ${n} games`,
    bars: killers.map(([c, k]) => ({ label: champ(c), value: k })), detail: null });
  const by = {}; G.forEach((g) => { if (g.rival) (by[g.rival] = by[g.rival] || []).push(g); });
  const faced = Object.entries(by).filter(([, l]) => l.length >= 2).map(([c, l]) => ({ c, l, net: l.filter((g) => !g.w).length - l.filter((g) => g.w).length }));
  const bane = faced.slice().sort((a, b) => b.net - a.net || b.l.length - a.l.length)[0], prey = faced.slice().sort((a, b) => a.net - b.net || b.l.length - a.l.length)[0];
  if (bane && bane.net >= 2) {
    const kills = bane.l.reduce((a, g) => a + (g.rk || 0), 0), behind = avg(bane.l.map((g) => g.gd15));
    add('who', { id: 'bane', score: 1.5 + bane.net * 0.6 + (bane.l.length - 2) * 0.3, title: `You are ${rec(bane.l)} against ${champ(bane.c)}`, big: rec(bane.l), unit: `when the enemy ${them} is ${champ(bane.c)}`,
      detail: `${kills ? `${champ(bane.c)} killed you ${plural(kills, 'time', 'times')} in those games. ` : ''}${behind != null && behind < -300 ? `At 15:00 you were ${gold(-behind)} gold behind on average.` : ''}`.trim() || null,
      fix: `Ban ${champ(bane.c)} until you have a plan for that matchup.` });
  }
  if (prey && prey.net <= -2 && (!bane || prey.c !== bane.c)) add('who', { id: 'prey', tone: 'good', score: 1, title: `You are ${rec(prey.l)} against ${champ(prey.c)}`, big: rec(prey.l), unit: `when the enemy ${them} is ${champ(prey.c)}`, detail: 'A matchup you already know how to play.' });

  /* ---------- when you play ---------- */
  const mine = (log || []).filter((g) => stats.queue === 'both' || !stats.queue || (stats.queue === 'ranked' ? g[4] === 'r' : g[4] === 'n')).map((g) => ({ t: g[0], s: g[1], w: g[2] })).sort((a, b) => a.t - b.t);
  if (mine.length >= 12) {
    let i = 0;   // a session is a run of games each started within 45 minutes of the last one ending
    mine.forEach((g, k) => { const p = mine[k - 1]; i = p && g.t - (p.t + p.s * 1000) <= 45 * 60000 ? i + 1 : 0; g.i = i; g.after = i ? p.w : null; g.after2 = i >= 2 && !p.w && !mine[k - 2].w; });
    const early = mine.filter((g) => g.i <= 1), late = mine.filter((g) => g.i >= 2);
    if (early.length >= 6 && late.length >= 6) {
      const gap = rate(early) - rate(late);
      if (gap >= 0.15) add('when', { id: 'session', score: 2 + gap * 10, title: 'You play worse the longer you sit', big: rec(late), unit: `from your third game in a row onward. In the first two of a sitting you are ${rec(early)}`,
        detail: 'A sitting is a run of games with less than 45 minutes between them, in any role.', fix: 'Play two, then take a real break before the third.' });
      else if (gap <= -0.15) add('when', { id: 'session', tone: 'good', score: 1, title: 'You get better as you warm up', big: rec(late), unit: `from your third game in a row onward. In the first two of a sitting you are ${rec(early)}`,
        detail: 'A sitting is a run of games with less than 45 minutes between them, in any role.', fix: 'Play a normal game first, and save ranked for when you are warm.' });
    }
    const afterL = mine.filter((g) => g.after === 0), afterW = mine.filter((g) => g.after === 1), after2 = mine.filter((g) => g.after2);
    if (afterL.length >= 6 && afterW.length >= 4 && rate(afterW) - rate(afterL) >= 0.15) add('when', { id: 'afterloss', score: 2 + (rate(afterW) - rate(afterL)) * 10, title: 'A loss follows you into the next game', big: rec(afterL),
      unit: `in games you started within 45 minutes of a loss. After a win you are ${rec(afterW)}`, detail: after2.length >= 4 ? `After two losses in a row it is ${rec(after2)}.` : null,
      fix: after2.length >= 4 && rate(after2) < rate(afterL) ? 'After a loss, wait ten minutes before you queue. After two in a row, stop for the day.' : 'After a loss, wait ten minutes before you queue again.' });
    const part = (h) => (h < 5 ? 'late' : h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening');
    const words = { late: 'After midnight', morning: 'In the morning', afternoon: 'In the afternoon', evening: 'In the evening' };
    const byPart = {}; mine.forEach((g) => { const k = part(new Date(g.t).getHours()); (byPart[k] = byPart[k] || []).push(g); });
    const worstPart = Object.entries(byPart).filter(([, l]) => l.length >= 6).map(([k, l]) => ({ k, l, rest: mine.filter((g) => !l.includes(g)) })).filter((x) => x.rest.length >= 6).sort((a, b) => (rate(a.l) - rate(a.rest)) - (rate(b.l) - rate(b.rest)))[0];
    if (worstPart && rate(worstPart.rest) - rate(worstPart.l) >= 0.2) add('when', { id: 'hours', score: 1.5 + (rate(worstPart.rest) - rate(worstPart.l)) * 8, title: `${words[worstPart.k]} you are ${rec(worstPart.l)}`, big: rec(worstPart.l),
      unit: `${words[worstPart.k].toLowerCase()}, by your own clock. The rest of the day you are ${rec(worstPart.rest)}`, detail: null, fix: worstPart.k === 'late' ? 'Make midnight the end of ranked for the day.' : `Keep ranked for the hours you win in, and play normal games ${words[worstPart.k].toLowerCase()}.` });
  }
  const short = G.filter((g) => g.s < 25 * 60), long = G.filter((g) => g.s > 33 * 60);
  if (short.length >= 4 && long.length >= 4 && Math.abs(rate(short) - rate(long)) >= 0.25) {
    const fast = rate(short) > rate(long);
    add('when', { id: 'length', score: 1.5 + Math.abs(rate(short) - rate(long)) * 5, tone: 'bad', title: fast ? 'Long games slip away from you' : 'You lose the short games', big: rec(fast ? long : short),
      unit: fast ? `in games over 33 minutes. Under 25 minutes you are ${rec(short)}` : `in games under 25 minutes. Over 33 minutes you are ${rec(long)}`, detail: null,
      fix: fast ? 'Your leads fade. Once you are ahead, group for towers and Baron with your team instead of farming alone or hunting kills.' : 'The early game is where you lose. Play the first ten minutes to stay alive and even, and let the game come to you.' });
  }
  const blue = G.filter((g) => g.side === 'b'), red = G.filter((g) => g.side === 'r');
  if (blue.length >= 6 && red.length >= 6 && Math.abs(rate(blue) - rate(red)) >= 0.25) add('when', { id: 'side', tone: 'info', score: 0.8, title: `You are better on ${rate(blue) > rate(red) ? 'blue' : 'red'} side`, big: rec(rate(blue) > rate(red) ? red : blue),
    unit: `on ${rate(blue) > rate(red) ? 'red' : 'blue'} side, against ${rec(rate(blue) > rate(red) ? blue : red)} on the other`, detail: 'Blue side starts bottom left. The map is mirrored on the other side, so your wards and your paths have to be too.' });

  /* ---------- farm and gold ---------- */
  if (role !== 'support') {
    const key = role === 'jungle' ? ['j10', 'j20', 'j'] : ['c10', 'c20', 'cs'], unit = role === 'jungle' ? 'jungle CS' : 'CS';
    const full = G.filter((g) => g[key[0]] != null && g[key[1]] != null && g[key[2]] != null && g.s >= 22 * 60);
    if (full.length >= 5) {
      const a = avg(full.map((g) => g[key[0]] / 10)), b = avg(full.map((g) => (g[key[1]] - g[key[0]]) / 10)), lateG = full.filter((g) => g.s >= 26 * 60), c = lateG.length >= 3 ? avg(lateG.map((g) => (g[key[2]] - g[key[1]]) / (g.s / 60 - 20))) : null;
      if (a - b >= 0.8) add('gold', { id: 'phases', score: 1.5 + (a - b), title: role === 'jungle' ? 'Your clearing slows after 10:00' : 'Your farm drops once the lane ends', big: `${a.toFixed(1)} → ${b.toFixed(1)}`,
        unit: `${unit} a minute, before 10:00 and from 10:00 to 20:00`, detail: c != null ? `After 20:00 it is ${c.toFixed(1)}. Gold from farm is the part of your income that does not depend on anyone making a mistake.` : null,
        fix: role === 'jungle' ? 'Between objectives, clear the camps on the side you are already on before you walk to a lane.' : 'After the first tower falls, catch the side lane wave that is pushing toward you between fights.' });
      else add('gold', { id: 'phases', tone: 'info', score: 0.4, title: `${unit === 'CS' ? 'Farm' : 'Clearing'} by phase`, big: `${a.toFixed(1)} → ${b.toFixed(1)}`, unit: `${unit} a minute, before 10:00 and from 10:00 to 20:00`, detail: c != null ? `After 20:00 it is ${c.toFixed(1)}.` : null });
    }
  }
  const timed = G.filter((g) => g.gd15 != null), ahead = timed.filter((g) => g.gd15 >= 700), behind = timed.filter((g) => g.gd15 <= -700);
  if (ahead.length >= 5) {
    const r = rate(ahead), tone = r >= 0.7 ? 'good' : r <= 0.5 ? 'bad' : 'info';
    add('gold', { id: 'lead', tone, score: tone === 'bad' ? 2.5 + (0.5 - r) * 8 : tone === 'good' ? 1 : 0.5, title: tone === 'good' ? 'You close out the games you lead' : tone === 'bad' ? 'You lose games you were winning' : 'What a lead at 15:00 is worth to you', big: rec(ahead),
      unit: `when you were 700 gold or more ahead of the enemy ${them} at 15:00`, detail: behind.length >= 3 ? `From 700 or more behind you are ${rec(behind)}.` : null,
      fix: tone === 'bad' ? 'With a lead, your next move is a tower or an objective with your team. Another solo kill adds little, and a death hands the lead back.' : null });
  }

  /* ---------- vision ---------- */
  const warded = v4.filter((g) => g.we != null);
  if (warded.length >= 5) {
    const first = avg(warded.map((g) => g.w1)), early = avg(warded.map((g) => g.we)), none = warded.filter((g) => g.we === 0).length, want = role === 'support' ? 5 : 3;
    const slow = first != null && first > 4.5, few = early < want - 0.5, bad = slow || few;
    if (first != null) add('see', { id: 'ward', tone: bad ? 'bad' : 'info', score: bad ? 1.5 + Math.max(0, want - early) * 0.6 + (slow ? (first - 4.5) * 0.3 : 0) : 0.4,
      title: slow ? 'Your first ward of the lane comes late' : few ? 'Few wards in the first ten minutes' : 'Wards in the first ten minutes', big: slow ? mmss(first) : early.toFixed(1),
      unit: slow ? `is when your first ward goes down once the lane has started, on average. You place ${early.toFixed(1)} before 10:00` : `wards placed between 1:30 and 10:00, on average. The first goes down at ${mmss(first)}`,
      detail: `A ward dropped in the first 90 seconds is not counted.${none ? ` In ${plural(none, 'game', 'games')} you placed none in that time.` : ''}${role === 'top' && all.lane && all.lane.gank_deaths ? ` ${all.lane.gank_deaths} of your early deaths had their jungler in them.` : ''}`,
      fix: bad ? (role === 'top' ? 'Use your trinket the first time your wave crosses the middle, in the river brush. Then again every time it comes back.' : role === 'jungle' ? 'Drop your trinket at the enemy buff or the river on your first clear, and again each time you pass.' : 'Have a ward in the river and one in the lane brush before 3:00, and refill whenever you recall.') : null });
    if (role !== 'top') {
      const lens = warded.filter((g) => g.lens === 1).length;
      if (lens / warded.length < 0.5) add('see', { id: 'lens', score: 1.2 + (0.5 - lens / warded.length) * 3, title: 'You rarely swap to Oracle Lens', big: `${lens}`, unit: `of ${warded.length} games had you buy it`,
        detail: 'Oracle Lens is the free red trinket that shows and disables enemy wards. Without it, the enemy sees every objective you set up.', fix: role === 'jungle' ? 'Swap to Oracle Lens on your first recall after your first item, and sweep the pit before every dragon.' : 'Swap to Oracle Lens as soon as your support item upgrades and gives you wards of its own.' });
    }
  }

  /* ---------- a jungler's path ---------- */
  if (role === 'jungle') {
    const f5 = all.farm && all.farm[5] ? all.farm[5].jcs : null, fg = v4.filter((g) => g.fg != null);
    if (f5) add('path', { id: 'clear', tone: f5[0] < f5[1] - 3 ? 'bad' : 'info', score: f5[0] < f5[1] - 3 ? 1.5 + (f5[1] - f5[0]) / 4 : 0.6, title: f5[0] < f5[1] - 3 ? 'Your first clear is slower than theirs' : 'Your first five minutes', big: `${Math.round(f5[0])} vs ${Math.round(f5[1])}`,
      unit: 'jungle CS at 5:00, you against the enemy jungler', detail: `One camp is 4.${W.farm && L.farm && W.farm[5] && L.farm[5] ? ` In wins you have ${Math.round(W.farm[5].jcs[0])}, in losses ${Math.round(L.farm[5].jcs[0])}.` : ''}`,
      fix: f5[0] < f5[1] - 3 ? 'Clear camp to camp without stopping, and leave the first gank until your clear brings you next to a lane.' : null });
    if (fg.length >= 5) {
      const w = avg(fg.filter((g) => g.w).map((g) => g.fg)), l = avg(fg.filter((g) => !g.w).map((g) => g.fg)), never = v4.length - fg.length;
      add('path', { id: 'firstgank', tone: 'info', score: 0.7, title: 'Your first gank that works', big: mmss(avg(fg.map((g) => g.fg))), unit: 'is when your first kill or assist in a lane comes, on average',
        detail: `${w != null && l != null ? `In wins it is ${mmss(w)}, in losses ${mmss(l)}. ` : ''}${never ? `In ${plural(never, 'game', 'games')} there was none before 15:00.` : ''}`.trim() || null });
    }
    const visits = LANES.map((k) => ({ k, name: k.replace('_lane', ''), pay: all.ganks[k][0] + all.ganks[k][1], died: all.ganks[k][2] })), paid = visits.reduce((a, v) => a + v.pay, 0);
    if (paid >= 15) {
      const best = visits.slice().sort((a, b) => b.pay - a.pay)[0], least = visits.slice().sort((a, b) => a.pay - b.pay)[0], clear = best.pay >= least.pay * 1.6;
      add('path', { id: 'lanes', tone: 'info', score: clear ? 1.2 : 0.5, title: clear ? `Your early ganks work ${best.name}, not ${least.name}` : 'Where your early ganks pay', big: null, unit: `Kills and assists in each lane before 15:00, over ${n} games`,
        bars: visits.map((v) => ({ label: v.name[0].toUpperCase() + v.name.slice(1), value: v.pay, note: v.died ? plural(v.died, 'death', 'deaths') + ' there' : null, good: true })), detail: null });
    }
  }

  /* ---------- small numbers ---------- */
  if (has4) {
    const tiles = [];
    const dmg = avg(v4.map((g) => g.dmg));
    if (all.dead != null) tiles.push(['Time dead', mmss(all.dead / 60), `a game, about ${deadShare}% of it`]);
    if (dmg != null) tiles.push(['Damage', Math.round(dmg) + '%', "of your team's, to champions"]);
    if (all.lane && all.lane.games && role === 'top') tiles.push(['Solo kills', (all.lane.solo_kills / n).toFixed(1), 'a game before 15:00']);
    const crab = role === 'jungle' ? avg(v4.map((g) => g.crab)) : null;
    if (crab != null) tiles.push(['River crabs', crab.toFixed(1), 'a game']);
    if (tiles.length >= 2) add('gold', { id: 'small', tone: 'info', score: 0.1, title: 'Small numbers', big: null, unit: null, tiles, detail: null });
  }

  const order = GROUPS.map(([id]) => id);
  // group by group; inside a group the overview card leads, then the strongest finding
  return out.sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group) || (b.first ? 1 : 0) - (a.first ? 1 : 0) || b.score - a.score);
}

/** The single habit worth leading with: the highest-scoring one that is a problem. */
export const topHabit = (list) => list.filter((h) => h.tone === 'bad' && h.fix).sort((a, b) => b.score - a.score)[0] || null;
