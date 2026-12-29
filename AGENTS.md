# Gym Dashboard, for agents

Read this before you change anything. It covers what the service does, how it works out its answers, what the owner has
already decided, and what tends to go wrong. [README.md](README.md) has setup and use, [docs/research.md](docs/research.md)
the evidence behind every training rule.

## What it is

People upload the CSV export of their [Hevy](https://www.hevyapp.com) training log. The dashboard tells them whether training is
working and what to do next: a target per exercise, lifts that are stuck and what to try, muscles that get too few sets,
and a plan for next week. It also tracks body weight, steps, goals and progress photos, learns routines from workout names and compares friends.

**Every page has to answer "what can I improve?"** A chart that only shows what happened is not finished.
Photos is the exception, see below.

It is in development and has only run locally. There is no production, and local data may be thrown away.

## How it works

```
Hevy CSV ─> HevyCsvParser ─> ImportWorkouts ─> Postgres (sets as logged)
                                                  │
                     every question about training reads one person's whole log
                                                  │
                                        Training (worked out in memory)
                                                  │
                     api ─> REST, as in api/openapi.yaml ─> generated client ─> web pages
```

- **Only what was logged or set by hand is stored.** Estimated 1RM, trends, records, targets and learned
  routines are worked out on every request, so a changed rule applies to all history at once, without a migration.
  `Training` is where to start reading: it leads to every answer.
- **The contract comes first.** `api/openapi.yaml` generates the Spring interfaces and DTOs during the Maven build, and the
  TypeScript client with its TanStack Query options. An answer leaves out what is null.
- **An import never deletes.** A workout is recognised by person and start time. New ones are added, edited ones replaced. One that
  is gone from the file moves to a new start time when a new one there overlaps with it, or is
  the same in all but the time and at most 3 days away.
- **Keycloak has the accounts.** The api only checks tokens, and `user_id` is the token's subject. There is no user table.
- **Friends** are the `person` parameter in the address of every page and in every api request that reads training,
  steps or goals. Only `ShareTraining.visibleTo` decides who sees whom. Never read someone's log around it.
- **Photos are for the person in them only**, not for friends. So `KeepPhotos` and its endpoints take no `person`. Keep it that way.
- **Body weight is private too**, for now. `TrackBodyWeight` takes no `person`, and `SetGoals` leaves goals for body weight out for a
  friend, as they say what someone weighs. The same goes for anything worked out from it, such as strength for body weight.
- **Photos are in Postgres**, in two sizes that the web app makes (`web/src/lib/photos.ts`). Drawing them again also takes out
  where they were taken. An `<img>` can't send a token, so `PhotoImage` fetches them through the client.

## Where things are

| To change | Go to |
| --- | --- |
| A training rule or number | Its topic in `backend/src/main/java/gym`, see below. Constants are at the top of each class |
| Which muscles an exercise trains | `backend/src/main/resources/muscles.csv`, a table of words in the name. No Java needed |
| What the api returns | `api/openapi.yaml`, then the `…Dtos` classes in `gym/api` |
| What is stored | The `…Entity` and `…Repository` of the topic, migrations in `backend/src/main/resources/db/migration` |
| Who may see what | `gym/friends/ShareTraining.java` |
| A page or its address | `web/src/pages` and `web/src/router.tsx` |
| Something that knows about training | `web/src/features` |
| A chart or control that doesn't | `web/src/components`, with a story |
| Steps: what a day counts as, and the tips | `web/src/features/steps.ts` |
| Goals: the words, the marks on a chart | `web/src/features/goals.ts`, `web/src/components/charts/goalMarks.tsx` |
| Every set to do next, and what differs from last time | `web/src/features/nextSets.ts`, `RoutineSheet.tsx` for the Routines page and `SetLines.tsx` for lists |
| Tips on a page | `web/src/features/Improve.tsx`, the card all pages share |
| How a page is laid out | [docs/design.md](docs/design.md), then `Cockpit`, `Browse` and `WithRail` in `web/src/components/ui/Cockpit.tsx` |
| Colours, and the setting for them | `web/src/colours.css` and `web/src/features/Colours.tsx` |
| A setting | The account menu, `web/src/features/UserMenu.tsx`. In the database when it has to be the same everywhere (photo day), otherwise in the browser (colours) |
| A reminder | `web/src/features/Reminder.tsx`, and `web/src/lib/skip.ts` for putting one off, which only that browser remembers |
| Numbers, dates and names as text | `web/src/lib/format.ts` and `dates.ts` |

### The backend, by topic

Each package in `backend/src/main/java/gym` is one topic. A package only uses the ones below it, so from the bottom up they can
be read one by one.

| Package | What is in it |
| --- | --- |
| `api` | One controller per part of the contract, and `…Dtos` that turn answers into what the contract promises |
| `goals` | What someone wants to lift or weigh in 3, 6 or 12 months, and how far they are |
| `training` | `Training`, one person's training and the way to everything below. `ReviewTraining` loads it, for them or a friend |
| `weeks` | How a week went, against the four before it |
| `workouts` | How a workout went, exercise by exercise |
| `routines` | Routines, learned or set up by hand, and the plan for next week |
| `muscles` | Sets a week per muscle |
| `lifts` | One exercise over time: estimated 1RM, trend, records, volume and the next target |
| `log` | What was logged: workouts and their sets, and `TrainingLog` to look things up |
| `exercises` | Exercises, their muscles and rep ranges |
| `imports`, `photos`, `bodyweight`, `steps`, `friends` | Each by itself: the use case, its records, entities and repositories |
| `shared`, `security` | Weeks, medians and errors, and checking tokens |

Use cases have a verb for a name (`ImportWorkouts`, `PlanRoutines`) and hold the transactions. What is worked out from the log
is plain Java that knows nothing about Spring or the database: a repository turns entities into records first.

Whatever can be missing is `@Nullable`, with a comment on when if the code doesn't show it. Everything else is always there:
every package says so with `@NullMarked` in its `package-info.java`, so a new one needs that too. Spring Data then refuses a
null at a repository.

Repositories are Spring Data JPA interfaces, with `@Query` where a method name isn't enough. They extend the empty `Repository`
and only have what they declare, always with the user in it. `JpaRepository` would add `findById` and `findAll`, which also find
what is someone else's.

## The training rules in short

| Term | Meaning | Class |
| --- | --- | --- |
| Working set | Everything but warm-ups | `LoggedSet` |
| Volume | Weight × reps over working sets, in kg | `LoggedSet`, `LiftVolume` |
| Estimated 1RM | Epley, no estimate above 12 reps, RPE left out on purpose | `OneRepMax` |
| Trend | Best of the last 4 sessions against the best of the 4 before. Within 2.5% is holding, and it starts anew after a break of 6 weeks | `Progress` |
| Next target | A rep more on one set until the best set is at the top of the range, then weight. Skips one light day | `DoubleProgression` |
| Size, strength | Build up in 8–12 or in 5–8 reps. It is saved as the rep range of the exercise, so every target follows at once | `SizeOrStrength.tsx` in the web app |
| Next sets | Every set for next time. The heaviest get the target, lighter and drop sets stay as they were. An extra one is like the last regular set, with a fifth fewer reps after failure and a tenth fewer after RPE 10 | `NextSets` |
| Stuck | 3 sessions in a row no better than before at that weight, in best set and total reps. Then the next target is heavier too | `DoubleProgression` |
| Target hit | Every set of the target from before a workout was done, at that weight or more. Worked out with the rules of today | `TargetResult` |
| Tip | A target that asks for more than the usual rep, or sets that next week's plan moves | `Improve.tsx` in the web app |
| Spare reps | A set at RPE 10 had a rep left if a later set at that weight or more had as many reps | `SpareReps` |
| Sets per muscle | Main muscle counts 1, assisting ones ½. 10–20 a week is the target | `MuscleSets`, `MuscleGroup` |
| Routine | A name used 3 times. Default Hevy names are matched by their exercises | `RoutineFinder` |
| Photos due | A week after the last ones, or the photo day closest to that. No reminder before the first | `PhotoDiary` |
| Weight due | Every day without a weigh-in. No reminder before the first | `WeightDue` in the web app |
| Step goal | Steps a day, from a day on. Each day is held against the goal of that time, and the first goal also goes for the days before it | `StepDiary` |
| Reached, missed | At the goal of that day or under it. Today is neither until it gets there, and a day that wasn't filled in is never a miss | `steps.ts` in the web app |
| Steps due | Yesterday, when it isn't filled in. No reminder before the first day | `StepsDue` in the web app |
| Goal | A weight and reps, or a body weight, within 3, 6 or 12 months. Measured on estimated 1RM or the trend, reached only by a real set | `GoalProgress` |
| Behind pace | Under the straight line from the first day of a goal to the last, by more than 1 kg or a quarter of a small goal. Not a prediction | `goals.ts` in the web app |
| Next week | Usual days, routines in turn, a few sets moved to muscles that get too few | `WeekPlanner` |

- "Recent" counts back from the last workout in the log, not from today. Old exports have to work as well.
- Muscle groups are a guess from the exercise name, as Hevy doesn't export them. `MuscleGuess` looks them up in `muscles.csv`,
  where the first line that fits wins. A guess isn't stored, so a better table applies to all history. People can correct them.
- Volume can't be compared between exercises, and more is not always better. It gets no good or bad colour.
- Nullable numbers mean "can't tell". Show that or leave it out, never turn it into 0.

## What the owner decided

Don't bring these back or undo them without asking:

- **No connection to the Hevy API for now.** They change their routines in Hevy by hand, once a week. So everything to change is
  on the Routines page, and a routine stays the same all week.
- **Tips come from the numbers of that lift**, and say what to lift: a weight, reps or sets. Rejected as no help: "do it earlier in
  the workout" (something has to come later) and "leave a rep in the tank". Others that are gone, and why, are in
  [docs/research.md](docs/research.md).
- **Show raw volume** wherever a lift or routine shows up, next to what it was before.
- **Weeks are picked in a calendar**, not on a timeline. Navigation goes from week to workout to exercise.
- **A workout shows one exercise at a time**, starting with the whole workout.
- **Exercises are listed by muscle**, with a List/Map switch. The card layout is gone.
- **Muscles are a spider web chart**, not coloured cells.
- **Reminders are on the Week page**, for photos and for the weight of today, and can be put off. The photo day is kept with the
  account, as the reminder has to come on the same day everywhere.
- **No tips on the Photos page.** People go there to look.
- **The menu says it in words when photos are due.** A dot was tried and nobody could tell what it meant.
- **The colours are Volt or Plates**, as people choose in the account menu. Blue, green and violet tints of one dark design were
  rejected as not daring.
- **Goals are a board**: a page with a tile for each lift, and all goals of that lift behind it. Two other versions are gone: only on the
  pages of the lifts, and a year plan with a row for each lift.
- **A goal on a chart starts on its first day** and goes on until it is due, with the side to get to filled in. A line across the whole
  chart looked as if the goal had always been there. Only the one to work on now is drawn: all goals up to a year from now squeezed
  what was lifted into a corner.
- **A routine is shown set by set**: a box for every set, also the lighter ones, with what it was last time. "4 × … 10, 9" left people
  guessing whether that is 4 sets or 2. Two other versions are gone: the whole week side by side, and only what to change in Hevy.
- **An extra set never asks for as many reps as the set to failure before it.**
- **Friends see steps and goals, but not body weight.** To do: a setting for whether friends see your body weight. Until then it stays
  hidden.
- **Size or strength is picked per exercise**, above its next target. Not one switch for everything, as heavy sets suit a squat better
  than a lateral raise. Until someone picks, the range follows their recent sets.

## How to work here

- **Move fast and react to feedback.** The owner judges by using the running app.
- **Every round gets its own branch off `master`.** Merging and pushing are the owner's call.
- **A commit message says what changed**, not why or how it came about: a short subject such as "Add progress photos", then a
  bullet per change. No `Co-Authored-By` line.
- **When a layout could go several ways**, build them behind `useVersion` (`web/src/features/Versions.tsx`), let the owner
  pick, then delete the others.
- **A new training rule needs a reason**: research, or a pattern in real data. Write it in `docs/research.md` with its limits, and
  say so when it is a guess.
- **Look at the result in a browser**, on a phone width and in dark mode too. The tests run in jsdom, which has no layout.
- **Text in the app is plain English**, short, and says what to do. Comments explain why, not what.
- **A page is a panel, not a scroll.** Read [docs/design.md](docs/design.md) before adding anything to a page: a chart goes under the tile it
  explains.
- **Charts** have one axis, a table behind them, and never rely on colour alone. Colours are variables in
  `web/src/colours.css`, for two schemes in light and dark. A new one goes in all four.
- There is no formatter. Match the code around you: about 120 columns, and no semicolons in TypeScript.

## Run and check

```sh
make dev              # everything with live reload, at http://localhost:5173. Logs are in logs/
make test             # both suites. The api tests need podman or Docker for a real Postgres
make test-api         # or one side
make test-web
make generate         # the TypeScript client, after changing the contract
make check-generate   # does the client match the contract?
make storybook        # the components by themselves
npm --prefix web run typecheck
```

Check whether `make dev` is already running before starting it, as the ports are fixed. It picks up changes to Java and to the
contract by itself, in about ten seconds. When something doesn't show up, look in `logs/reload.log` for a compile error.
Stopping it leaves Postgres and Keycloak running. `make down` stops those too, and keeps the data.

**When tests or a browser time out, look at `free -m` before looking for a bug.** With memory and swap full, web tests that take
thirty seconds didn't finish in a minute. Run them in parts then, one after the other: `npx vitest run --shard=1/2 --maxWorkers=1`
in `web`, then `2/2`. Don't run the api tests and a browser at the same time.

Java tests that end in `IT` go through the whole api, one class per topic. They extend `IntegrationTest`, so they share one
running api and Postgres, and every test is a new user. It also holds every answer against the contract, so a value that is
required there but missing fails the test. Most of them skip the web server, which is quicker. `WebServerIT` is for what
depends on it. `SignInIT` and `FriendsIT` look up the addresses in the running api, so they check a new one without a change.
`mvn verify` runs them, `mvn test` only the quick ones.

Tests have their own shorthand: `Shorthand` writes down sets, sessions and whole logs, and `renderPage` with
`web/src/test/fixtures.ts` renders a page against a fake server that fails on requests it doesn't know. `renderApp` opens the
whole app at an address, for what has to do with the menu or a friend. Most of a page is behind a tile, so a test picks that
tile first. `stories.test.tsx` draws every story once. A chart draws nothing in jsdom until `pretendSize` gives it a size.

A Java test is named `method_whatHappens_expectedOutcome`, as in `nextTarget_repsStoppedMoving_addsWeight`:

- The method is the one the test calls for its answer, or `constructor`.
- In a class that ends in `IT` it is the `operationId` from the contract, or `anyRequest` for what goes for all of them.
- Tests of the web app are sentences: `it('says when more sets hardly help')`.

### Looking at it in a browser

Playwright is not a dependency, so install it outside the repository (`npm i playwright`, then
`npx playwright install chromium-headless-shell`).

- **Use an account of your own**, made with "Create an account" on the first page. Email addresses aren't checked. The other
  accounts are the owner's.
- **Sign in once, then move around inside the app**: `history.pushState(null, '', path)` followed by
  `dispatchEvent(new PopStateEvent('popstate'))`. A reload fetches every module again from the dev server, and a few at the same
  time take longer than a minute. Moving inside the app does all pages in fifteen seconds.
- **Don't put anyone's photo in a test, story or screenshot.** Draw something instead.
- **Tokens are in `sessionStorage`**, which `storageState` of Playwright does not keep.
- **Keycloak only sends people back to port 5173.** To look at a second checkout next to a running `make dev`, start only its web
  app with `WEB_PORT=5174 node node_modules/vite/bin/vite.js` in `web`, and Chromium with
  `--host-resolver-rules=MAP localhost:5173 127.0.0.1:5174`. It uses the api that is already running, unless `API_PORT` says otherwise.
  A build loads faster and takes less memory: `npx vite build --outDir <dir>`, then
  `npx vite preview --outDir <dir> --port 5174 --strictPort`.
- **Fake what the running api doesn't have yet** with `page.route('**/api/v1/…')`, before the first page loads. An answer that came
  earlier, also a 404, is kept.
- **A git worktree has no `node_modules`.** `cp -r --reflink=auto` from the main checkout is quicker than installing, for
  `web/node_modules` and `web/codegen/node_modules`.

## What tends to go wrong

- **Java 25 is required**, and the machine's default may be older. `make` picks the one from `.sdkmanrc`, a bare `mvn` doesn't.
- **Never edit generated code**: `web/src/api/generated` and `backend/target`. The first is committed, so regenerate it
  together with the contract.
- **The Java side is only generated again when `api/openapi.yaml` changes**, not when its settings in `pom.xml` do. Run
  `mvn clean` after changing those.
- **The client generator has its own TypeScript 6** in `web/codegen`, because it doesn't run on the TypeScript 7 of the app.
- **`jsdom` is pinned to 31.2.0.** With 31.3.0, Vitest 5.1.2 can't read uploaded files.
- **Flyway refuses an edited migration** that already ran. Add a new one.
- **Going back to a branch without the newest migration is fine.** Flyway warns that the database is ahead and starts anyway.
- **After saving something**, invalidate the queries. Nearly everything depends on the whole log, and data counts as fresh for five
  minutes. Photos are the exception: they are kept until they change, so invalidate only the one that did.
- **A new parameter in an address** has to be in the `validateSearch` of its page in `router.tsx`, or it is dropped.
- **Never commit** `.env` or an export. `*.csv` is ignored because it is someone's personal training data, except for
  `muscles.csv`. `IntegrationTest` has a few made-up rows in the same format.

Keep this file true: when a rule, decision or command here changes, change it here in the same commit.
