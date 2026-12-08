# Jungle coach

Positional report for a League of Legends jungler, built from the Riot API.

```
python riot_jungle_report.py "Name#TAG"              # fetch last 20 ranked solo games and analyse
python riot_jungle_report.py "Name#TAG" --offline    # re-run on the JSON already in data/
```

It keeps games played as JUNGLE that lasted over 5 minutes and reports, split by
win/loss and by champion: where and when you die and whether you were alone or
outnumbered, lane action before 15:00, the farm race against the enemy jungler,
where you were before every dragon / Voidgrub / Herald / Baron, and vision.

Outputs (in `out/`, git-ignored): `report.txt`, `deaths.csv`, `objectives.csv`,
`map_data.json` (compact `MAP_DATA` block for pasting) and `map_data_full.json`.
Raw match and timeline JSON is cached in `data/`.

The API key is never in code. Set `RIOT_API_KEY`, or run somewhere the
`X-Riot-Token` header is added for you. Python 3 standard library only.

## The website (`app/`)

Live at https://jungle-coach-forge-quant.vercel.app (private: username sign-in for two players).

A React 19 + Tailwind 4 + Motion site for Vercel, with Supabase logins and each player's own stats pulled from
the Riot API. Components are adapted from [Watermelon UI](https://ui.watermelon.sh) (MIT, see `app/src/wm/NOTICE.md`).

Animation is split in two: Motion drives layout and presence inside the components, and anime.js drives the
showpiece effects in `app/src/fx/` (the rippling dot-grid backdrop, particle bursts, letter reveals, self-drawing
gauges and map lanes). The look is dark only.

The effects are built so a phone can run them without repainting the page: the backdrop lights and a hero card's
travelling edge only ever move by `transform`, nothing keeps a blur filter once its animation ends, and cards that
start below the screen skip their entrance. Fonts are bundled with the site, files under `/assets` are cached for a
year, and a returning player sees their last known stats at once while the account is checked in the background.

Screens: Home (record, form, checkpoints, rules, game list), Learn and Drills (a course each for jungle, support and top), Map (checkpoints, leaks worked out from
your games, death map and charts), Review (every game, one at a time), Live (teams, in-game tracker, build and plan for any jungle, support or top champion)
and Me (profile, refresh, sign out). A switch in the header flips between the roles you play (your main role, plus any other coached role you have games in), and one under
it on Home and Map picks which games count: ranked solo, normal draft, or both. Swiftplay is not read, because it runs
on different timers.

Review is the record of every game: all roles, ranked and normal, kept for good rather than the latest 20. Each game
opens its own screen with what stood out, every death in order on the map, the gold race against the opposing player,
the objectives, and a box for your own notes; a game can be marked as reviewed. Older games can be pulled from there,
up to the last 100 of each kind.

Top lane is the third coached role. Its rules are deaths, CS a minute and a control ward; its checkpoints and leaks come
from the lane itself: the CS and gold race against the lane opponent, early deaths split into lost 1v1s and ganks (their
jungler got the kill or an assist), plates and whose outer tower fell first, and solo kills. The Map adds those as a
lane card, a CS race chart and two extra death filters. Live reads the top matchup and the enemy jungler, and Kled and
Renekton have their own notes. The course is ten lessons and 68 drill questions, with a set each for Kled and Renekton.

Habits (a section of the Map tab, with the strongest one repeated on Home) are patterns in how one player plays, shown
only when that player's own numbers say so: every death sorted into one kind (under a tower, ganked, one enemy alone,
caught alone, outnumbered, a lost fight, a fight that got a kill back), gold held when dying, shutdown gold given away,
the champions that beat them and the ones that land the kills, whether they play worse late in a sitting, after a loss
or at certain hours, farm by phase of the game, what a lead at 15:00 is worth, when the first ward of the lane goes
down, Oracle Lens, and for a jungler the first clear, the first gank and where early ganks pay. All of it comes from
Riot's match and timeline data. Replay files are not used: their contents cannot be read outside the game client.

The tracker needs no taps for objectives: it counts down from the game clock to the first dragon, Voidgrubs, Rift
Herald and Baron. In Drills, once you answer, every wrong option shows why it is wrong.

Live can fill the teams from a picture: a screenshot of champion select, the loading screen or the scoreboard, or a
phone photo of the monitor (on a computer, pasting a screenshot works too). The picture is shrunk in the browser, sent
to `/api/teams`, and read by a vision model through Vercel AI Gateway; the ten champions come back by team and lane
and are put in their rows, and the card says which model read them. The picture is not stored. It needs no key of its
own: on Vercel the function signs in to the gateway with the deployment's own short-lived token.

Which model reads the picture depends on the Vercel team's AI Gateway credit. The function always asks for Claude
(Opus 5.5) first. The gateway's free tier serves no Claude model, so on a team that has not bought credit that request
is refused and the picture is read by a model the free tier does serve (GPT-5.2, then Gemini 2.5 Flash), paid from the
free allowance: about 0.7 cents a picture in Vercel's usage records. Once the team has bought credit, Claude answers
and nothing in the code needs to change. `scripts/check-teams.mjs <username> <picture>` sends a picture to the
deployed function and prints what was read and by which model.

### Deploy

1. **Supabase.** In the project's SQL editor run `app/supabase/schema.sql`. Copy the project URL and the
   publishable (anon) key from Project Settings > API.
2. **Vercel.** New Project > import this repository > set **Root Directory** to `app` (framework: Vite).
   Add these environment variables, then deploy:

   | Name | Value | Where it is used |
   |---|---|---|
   | `VITE_SUPABASE_URL` | Supabase project URL | browser and server |
   | `VITE_SUPABASE_ANON_KEY` | Supabase publishable (anon) key | browser and server |
   | `RIOT_API_KEY` | your Riot API key | server only |

   No database secret is needed: the stats function acts as the signed-in player, under row-level security.
3. **Accounts.** Sign-in is a username and a password, with no emails. The site is private: only the usernames
   in `app/server/players.mjs` can sign in or pull stats. To add a player, run `app/supabase/add-player.sql`
   with their details, then add the username to that list. Players change their own password on the Me tab.
4. **Lock it.** In Supabase > Authentication > Sign In / Providers, turn off "Allow new users to sign up", so
   nobody can create accounts with the public key.

Vercel builds from the repository's production branch (normally `main`); either merge this work into `main` or
change the production branch in the Vercel project's settings.

### How stats work

`POST /api/sync` (in `app/api/sync.js`) checks the signed-in user is on that list, pulls up to three new games per call (ranked solo and normal draft)
from Riot, analyses each one (`app/server/analysis.mjs`) and stores the result in Supabase. The browser repeats
the call until it reports done, then reads the rolled-up stats. It runs automatically when stats are more than
30 minutes old, and from the Update button.

### Develop and check

```
cd app && npm install
npm run dev                                   # needs app/.env.local (see app/.env.example); /api needs `vercel dev`
node scripts/check-analysis.mjs               # JS analysis vs the Python report on the same raw games
node scripts/check-sync.mjs "Name#TAG" na     # real sync loop against Riot with an in-memory database
SUPABASE_URL=... SUPABASE_ANON_KEY=... RIOT_API_KEY=... PLAYER_PASSWORD=... node scripts/check-live.mjs <username>   # real sign-in + sync
node scripts/check-insights.mjs "Name#TAG" na support   # the checkpoints, leaks and strengths a player would see
node scripts/make-demo.mjs && VITE_DEMO=1 npx vite build && node scripts/shot.mjs live dark scripts/steps-live.mjs support   # last word: jungle, support or top
VITE_DEMO=1 npx vite build && node scripts/perf.mjs   # how busy the page is in a phone-sized, slowed-down browser
```

`VITE_DEMO=1` builds a no-login version that reads `public/demo-stats.json` (git-ignored) for local checks only.
