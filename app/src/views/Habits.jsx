import { motion } from 'motion/react';
import { Card, CardContent } from '../wm/card';
import { cn } from '../wm/utils';
import { Callout, Eyebrow, Lead, Rise, Screen } from '../ui';
import { GROUPS, habits } from '../lib/habits';
import { queueWords } from '../lib/queues';
import { useSession } from '../session';

/* A short ranked list: who killed you, how you died. Pink for what hurts, lime for the row that is fine. */
function Bars({ rows }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
      {rows.map((r, i) => (
        <li key={r.label} className="flex flex-col gap-1">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="leading-snug">{r.label}</span>
            <span className="tnum shrink-0 font-semibold">{r.value}{r.note && <span className="ml-1.5 font-normal text-muted-foreground">{r.note}</span>}</span>
          </div>
          <div className="h-2 rounded-full bg-white/[0.06]">
            <motion.i className={cn('block h-full min-w-[3px] rounded-full', r.good ? 'bg-good' : 'bg-bad')} initial={{ width: 0 }} animate={{ width: (r.value / max) * 100 + '%' }} transition={{ type: 'spring', stiffness: 140, damping: 22, delay: i * 0.04 }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/* One finding: a headline, the number behind it, and (when it is a problem) the one thing to do about it. */
export function Habit({ h, eyebrow }) {
  return (
    <Card>
      <CardContent className="flex flex-col gap-2.5">
        {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
        <h3 className="m-0 text-lg leading-tight font-bold tracking-tight">{h.title}</h3>
        {(h.big || h.unit) && (
          <p className="m-0 text-sm text-muted-foreground">
            {h.big && <span className={cn('font-display tnum mr-2 text-2xl leading-none font-black', h.tone === 'bad' ? 'text-bad' : h.tone === 'good' ? 'text-good' : 'text-foreground')}>{h.big}</span>}
            {h.unit}
          </p>
        )}
        {h.bars && <Bars rows={h.bars} />}
        {h.tiles && (
          <div className="grid grid-cols-2 gap-2">
            {h.tiles.map(([label, val, sub]) => (
              <div key={label} className="rounded-xl bg-muted/60 px-3 py-2.5">
                <div className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase">{label}</div>
                <div className="tnum text-2xl font-extrabold tracking-tight">{val}</div>
                <div className="text-[13px] text-muted-foreground">{sub}</div>
              </div>
            ))}
          </div>
        )}
        {h.detail && <Lead className="text-sm">{h.detail}</Lead>}
        {h.fix && <Callout label={h.tone === 'good' ? 'Keep it' : 'Do this'}>{h.fix}</Callout>}
      </CardContent>
    </Card>
  );
}

/* The Habits section of the Map tab: everything the player's own games say about how they play, group by group. */
export default function Habits() {
  const { stats, log, role } = useSession();
  const list = habits(stats, log), words = queueWords(stats);
  const groups = GROUPS.map(([id, name]) => [name, list.filter((h) => h.group === id)]).filter(([, l]) => l.length);
  return (
    <Screen>
      <Rise className="flex flex-col gap-1.5">
        <Eyebrow>How you play</Eyebrow>
        <Lead>{list.length
          ? `Patterns in your own last ${stats.games} ${words.adj}${role} games. Nothing here is general advice: a card only shows up when your numbers say it. Small samples can mislead, so treat each one as something to watch for in your next few games.`
          : 'Nothing to show yet. This fills in once the site has five or more of your games in this role, analysed since this section was added. Use Update on the Home tab.'}</Lead>
      </Rise>
      {groups.map(([name, items]) => (
        <Rise key={name} className="flex flex-col gap-3">
          <Eyebrow className="mt-1">{name}</Eyebrow>
          {items.map((h) => <Habit key={h.id} h={h} />)}
        </Rise>
      ))}
    </Screen>
  );
}
