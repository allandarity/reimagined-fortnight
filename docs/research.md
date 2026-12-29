# How to show gym data so that it leads to progress

What the research says about feedback, strength estimates and training volume, and what this app does with it. The rules
themselves are in `backend/src/main/java/gym`, by topic.

## In short

| Question a lifter has | Shown as | Where |
| --- | --- | --- |
| Was this week better than last time? | One number (12 of 28 lifts), then a bar per lift | Week |
| What do I do next session? | A weight and reps per lift, those ready for more weight first | Week, Routines, after an upload |
| Is this lift going anywhere? | Dots per session with a line through the best of the last four, and one word: climbing, holding, slipping | Exercises |
| Am I doing enough for each muscle? | A spider web of sets per muscle with the 10–20 band, then week by week for one muscle | Muscles, Week |
| What do I do about a lift that is stuck? | More weight for fewer reps, or a rep more on the set that has room for it | Exercises, Routines, and wherever the lift shows up |
| What should next week look like? | The usual routines on the usual days, with sets moved to where they are needed | Routines |
| Which workouts go well? | Share of lifts that beat last time, per routine, and the lifts that hold it back | Workouts |
| At which reps do I have room? | Heaviest weight for 1–12 reps, last 90 days against all time | Exercise |
| Did I do better than last time, set by set? | This time next to the time before, per set | Workout |
| How much did I lift, and what changed? | Volume against the time before and the four weeks before, split into sets, reps and weight | Exercises, Routines, Workout, Week |
| Could that set have been better? | Sets at RPE 10 held against the sets after them | Workout, each exercise |
| Is more work paying off? | A map of strength against volume | Exercises |
| Do I walk enough, and on which days not? | Days that got to the goal, then the weekday that falls short with the steps it lacks | Steps, Week |
| Whose turn is it, and what is in it? | The routine done longest ago, with a target per exercise | Week, Routines |
| How do I compare with a friend? | Both on one scale, and progress since the start of the period | Friends |
| Will I get where I want to be? | How far ahead of an even pace or behind it, and on the chart where to be by when | Goals, Exercise, Weight |
| Is my weight really changing? | Weigh-ins as dots behind a smoothed line, plus kg per week | Weight |
| Do I look different, and what still needs work? | Two photos side by side, with weight and the sets a week in between | Photos |

## Show the result right away, next to last time

Lifters who get feedback while training perform better, and what they see works better than what they are told: an effect
of 1.11 for visual against 0.47 for verbal feedback in a meta-analysis ([Weakley et al. 2023][weakley]). That research is
mostly about bar speed within a session, so it supports quick visual feedback in general, not this exact dashboard.

So an upload goes straight to a review of the last workout: per exercise the sets, the change since last time, records and
the next target.

## Tell people what to do next

Progress comes from doing slightly more over time. Adding reps and adding weight both work: 43 trained people gained
similar muscle and strength over eight weeks either way ([Plotkin et al. 2022][plotkin]). The American College of Sports
Medicine advises adding 2–10% once someone can do one or two reps more than planned ([ACSM 2009][acsm]).

That is double progression, which is what the next target does. The first of these that applies:

1. **Lighter**, when every set fell more than two reps short of the range.
2. **Heavier**, as soon as the best set reaches the top of the range, or when it all felt like RPE 7 or less. Preferably a weight
   used before, because machines have odd stacks, otherwise about 5% more.
3. **Heavier too when the reps are stuck**: three sessions in a row that were no better than one before them at that weight, in the
   best set and in total.
4. **The same weight otherwise, with a rep more on one set**: the one that fell furthest behind the set before it, or the first
   when they all kept up.

At a new weight it asks for the reps that match the last estimated 1RM. Going back to the bottom of the range would often be a step
down. When they would end up more than two reps under the range, as from 10 to 12.5 kg, it asks for more reps first.

Someone who has been at their heaviest weight ever for ten sessions, also when it was time for more, has probably run out of
heavier ones. They are asked for more reps as well. For muscle that is as good, down to about 30% of the 1RM and as long as the sets
are hard ([Lopez et al. 2021][lopez], [Schoenfeld et al. 2021][continuum]). For strength, heavier is better.

This is how it held up against one person's export. Nobody told them what to do, and people go heavier on good days, so it shows
what goes together and not what causes what:

- **One set at the top is enough.** They went heavier 172 times with the first set at the top, and got the matching reps or more
  about nine times in ten. Waiting for the other sets had no clear benefit: within five sessions a set beat the best one in both
  weight and reps after 51% of 91 times they went heavier, and after 41% of 68 times they didn't. That difference can be luck.
- **One set at a time.** At the same weight, every set went up in 21% of 489 sessions. The set that the target points at went up in
  54%, the first in 40%. Part of that is because a set that went badly tends to go better next time anyway.
- **Heavier when stuck is a guess.** There were 20 such spells in the export, and they went heavier only twice. After two sessions
  without a rep more instead of three there is a bit more to go by: the best of the next four sessions was 7% higher when they went
  heavier (9 times), level when they stayed (41 times) and 2% lower when they went lighter (12 times). Some of that is the formula,
  which rates heavy sets a little higher.

**Size or strength is the rep range**: 8–12 or 5–8. Hard sets of both build muscle, and heavier ones are better for strength (see
above), so strength means more weight once a set gets 8 reps instead of 12. People pick it per exercise.

- **Not 3–5 for strength.** From three sets of 80 kg × 10, 9, 8 that range asks for 82.5 kg × 5, 5, 5, which is far too easy, and
  takes weeks to get heavy. 5–8 asks for 82.5 kg × 8, 8, 7.
- **What it does to one export**: of 52 lifts with a target, 41 are at 8–12, 9 at 5–8 and 2 at 12–20 by themselves. Strength for all
  of them changes 38 targets, 33 of those to more weight.
- That 5–8 is heavy enough is a guess. Heavier than that is possible with a range of your own.

Without a choice the range comes from the last five sessions (3–5, 5–8, 8–12 or 12–20), leaving out drop sets. After
one light day (more than 10% under the usual) the target builds on the session before it. A second one in a row counts as
the new normal.

**A target is only about the heaviest sets**, and many people do a lighter set or drop sets after those. The plan shows them as well, as
they were last time. When they were skipped then, they come from the last session that had them, up to six weeks back. That they
stay the same is a guess: nothing here says whether a lighter set has to go up too.

**An extra set has fewer reps when the one before it was all-out**: a fifth fewer after a set to failure and a tenth fewer after
RPE 10. Otherwise it is like the last regular set.

- **After failure** the number comes from 14 trained men who did three sets to failure at the same weight, in six exercises ([Senna et
  al. 2009][senna]). From the second to the third set they lost 19% of their reps on average with two minutes of rest and 9% with
  five. The app doesn't know how long someone rests, so it goes by the two minutes. The export can't tell: all seven sets marked as
  failure were the last of their exercise.
- **After RPE 10** it comes from the export: of 596 next sets at the same weight 64% had fewer reps, and the median was 10% fewer.
  That is less than after failure, as some of those sets had a rep left, see below.

Whether an extra set should be a heavy or a light one is a guess.

## Was the target hit?

A workout shows the target from before it next to what was done. It is hit with every set at that weight or more, in any order.
A heavier set for fewer reps is no hit, also when it is worth more.

None of it is stored, so an older target follows the rules of today and can differ from what was on screen then.

This is every target in the export, from the fourth session of each lift. The person hadn't seen any of them, so it is what to
compare with once people go by their targets:

| Target | Times | Hit | That weight, for fewer reps or sets | Less weight |
| --- | --- | --- | --- | --- |
| A rep more at the same weight | 891 | 19% | 43% | 38% |
| More weight, at the top of the range | 640 | 16% | 27% | 56% |
| A rep that was left | 126 | 37% | 46% | 17% |
| More reps, as there is no more weight | 23 | 22% | 78% | 0% |
| More weight, as the reps are stuck | 16 | 6% | 6% | 88% |
| All of them, with one to go lighter | 1,697 | 19% | 38% | 43% |

## Estimated 1RM: useful for the trend, not as a promise

- **Formula.** Epley, `weight × (1 + reps / 30)`. The common formulas do about equally well, and all get worse above roughly
  ten reps ([Marzagao 2026][marzagao], a preprint). So there is no estimate above 12 reps.
- **No correction for RPE.** People underestimate how many reps they had left by about one ([Halperin et al.
  2022][halperin]). More importantly, a correction makes strength appear to jump on the day someone starts logging RPE.
- **A trend instead of single days.** In the export this was built with, the estimate changed by 2.5% (median) from one
  session to the next. So a trend is the best of the last four sessions against the best of the four before, and changes within
  2.5% count as holding.
- **The best and not the median.** A light day, another gym or more weight for fewer reps says little about strength, and none of
  them can pull the best down. In the export, the median of three called 23% of 291 new bests holding or slipping, and the best of
  four 5%. It is steadier too: its word changed in 26% of sessions instead of 35%.
- **Anew after a break** of more than six weeks, as it is no wonder that a lift went down. It takes six sessions to tell.

## Volume: count sets per muscle per week

- **More sets, more growth, with diminishing returns.** A large analysis (67 studies, 2,058 people) finds this for
  muscle growth, and even stronger diminishing returns for strength ([Pelland et al. 2026][pelland]). An earlier one found
  0.37% extra growth per added set ([Schoenfeld et al. 2017][schoenfeld]).
- **Assisting muscles count for half.** This fitted the data best in Pelland et al. The authors of a follow-up warn that the
  half is a convention and not a measured value ([Remmert et al. 2026][remmert]). A bench press is one set for the chest and
  half a set for the triceps.
- **A band instead of a goal.** 10–20 sets a week is a common reading of these studies. It is not a hard limit in any of them.
- **Kilograms second.** Weight times reps mostly says which exercises were done: a leg press moves more than a curl. It is
  shown over time and compared with a usual week, but never decides whether a week was good.

## What to improve

Every page says what could be better, in the same card. Only what the log can show, and always something to do:

- **A lift** gets its next target when that asks for more than the usual rep: another weight, or a rep that was left. So a tip has a
  weight and reps, and never says something else than the target. Lifts that slip go first, then those that hold.
- **A muscle** under 10 sets a week gets what next week's plan changes: which exercise, in which routine, and how many sets.
- **A routine** gets the lifts that slip or are stuck in it.
- **Sets at RPE 10** get a mention for the lifts where half or more of them had a rep left. See below.
- **Missed workouts** get one when three or more of the last eight weeks had fewer than usual.
- **A friend's** lifts are named when they climb for them, hold or slip for you, and are at least 5 percentage points apart.
  That is twice what counts as holding, as either of the two can be that far off. The sets a week of both are next to it, as they
  are the first thing to look at. That they are the reason is not a given.

There used to be a list of causes for a stuck lift, with one piece of advice for the first that applied. Most of it said what might
be wrong and not what to lift, and could say something else than the target next to it. Not to bring back:

- **Rest longer.** Exports don't say how long someone rested. It also matters less than was thought: past 90 seconds there is no
  clear difference for muscle size ([Singer et al. 2024][rest], 9 studies).
- **Take an easier week.** The app said so when fewer lifts beat last time. In the export that came from going heavier, and from a
  day in another gym. A week off in the middle of nine brought no more muscle and less leg strength ([Coleman et al. 2024][deload],
  39 people).
- **Hold the volume, train it weekly or ignore the trend, try other reps.** Judgements without numbers behind them.
- **Do it earlier in the workout.** True for strength, but something has to come last.
- **Leave a rep in the tank.** That believed the logged RPE, which turned out to be the wrong question.

What it leaves out is on purpose. Rest days, weekday and length of the workout made no clear difference in the export this was
built with.

## Was that RPE 10 really a 10?

The next set is done tired. So whoever gets as many reps in it, at the same weight, had at least one left in the set before. The
app marks such a set as "more like 9", or lower when the next set had even more reps. When no later set at that weight exists,
like for the last one, it says nothing.

Tested on one person's export:

- 596 sets at RPE 10 were followed by a set at the same weight, and 36% were matched or beaten. It depends on the lift: 58% for leg
  extensions, 6% for chest flies.
- If those tens had something left, the next session should show it. It does: after a first set at RPE 10 that the second set
  matched, the next estimated 1RM was 2.5% higher (median of 150 sessions) and up 67% of the time. After an unmatched ten it was
  level (273 sessions) and up 45% of the time.
- At the same weight, the first set then got a rep more in 65% of 85 sessions. When the second set had one rep fewer it was 49% of
  63, and with two or more fewer 29% of 99.

A very long rest can also make a real ten repeatable, and exports don't say how long someone rested. So it is a strong hint and no
proof.

The best set of a session at RPE 10 also gets a note when it stays two reps or more below what the three sessions before pointed
to. That can be an off day as well as a set that stopped early, and the page names both.

## Volume

Volume is weight times reps over all working sets. Per lift it is compared over the last four weeks and the four before, as one
session more or less in a week would drown everything else. It never gets a colour for good or bad: heavier sets of fewer reps are
less volume and still progress. That is why it stands next to strength, on the map of all lifts and on each exercise, where the
change is split into sets, reps per set and weight.

It can't be compared between exercises. A leg press moves more kilos than a curl whatever the effort, so totals over a whole
workout mostly show which exercises were in it.

## Next week

**Next week** has the median number of workouts of the last eight weeks, on the days trained most, with the routines in turn. Muscles
under 10 sets get one set more per exercise, at most two per routine and a tenth in total. Muscles above 20 give some up. A routine
that comes back within the week is the same each time, so it has to be set up once. Forearms, lower back,
adductors and abductors have no target, as they work along in most exercises.

Workouts still to come this week go first, but only as many as there are usual days left for. What doesn't fit any more is what next
week starts with.

**Body weight** gets a warning when it drops by more than 1% or rises by more than 0.5% a week. The evidence is thin: one small study
on losing, where the difference was gone a year later ([Garthe et al. 2011][garthe]), and a review on gaining ([Iraki et al.
2019][iraki]). The app doesn't know the goal.

## Routines: learned, not asked for

A workout name that comes back three times is a routine. Its plan is every exercise done in at least half of the last six
sessions, in the usual order and with the usual number of sets. Next up is the routine in use that was done longest ago.

Workouts with a default Hevy name are matched by their exercises: how many they share with the last six sessions of each
routine done in the six weeks before, where an exercise that is always part of it counts more than one that rarely is. Tested on
186 named workouts of one person, leaving out the name, this gave an answer for 174 of them and was right for 97% of those.
Below a score of 0.35 a workout stays without a routine. Someone else's log may do better or worse.

## Comparing people

Absolute weights mostly show who is bigger or has trained longer, so progress since the start of the period stands next to
them. Lifts are matched by name. That works for free weights, but not for machines and cables, where 80 kg in one gym is not
80 kg in another, and the page says so.

## Different questions need different time spans

Per session for what to do next, per week for volume, per month for trends. Mixing them is how a normal bad day ends up
looking like a problem. That is why the pages are split the way they are, and why this week is compared with the last week a
lift was trained and not with the calendar week before.

## Body weight: the line, not the dots

Body weight goes up and down by a kilo or more with food and water. The line moves 10% towards each new weigh-in, a method
made popular by [The Hacker's Diet][hackers], adjusted for skipped days. The change per week is a straight line fitted
through the last 28 days.

The weekly average is the plain mean from Monday to Sunday, of the week of the last weigh-in. It says the same as the line, in a number that
is easy to check and to compare with the week before.

## Steps

Every day is held against the goal of that day. A day that wasn't filled in says nothing, so it is left out and never a miss.

- **It starts at 7,000 a day**, and that is only a suggestion. In 57 studies most of the benefit was there between 5,000 and 7,000: people
  who walked 7,000 steps had a 47% lower risk of dying than those with 2,000 ([Ding et al. 2025][ding]). That is what goes together and
  not what causes what, as healthy people walk more. So the app never asks to raise a goal past it.
- **A goal that is mostly missed gets a lower one**, when it was reached on fewer than a quarter of the last 14 days. The new one is what
  someone gets to on about two days in five, as in trials with goals that move along. In one, 64 people lost 390 steps a day over ten weeks
  instead of 1,350 with a fixed 10,000 ([Zhou et al. 2018][zhou]). In another with 96 people a fixed goal did more at first, and faded more
  than twice as fast ([Adams et al. 2017][adams]). The quarter is a guess, and so is raising it after 85% of the days.
- **The lowest weekday** is the average of the last eight weeks, once there are three of that day. Both numbers are a judgement.
- **100 steps are a minute of walking**: a common rule for a moderate pace, from a review of 38 studies ([Tudor-Locke et al.
  2018][cadence]).
- **The reminder asks for yesterday**, as today isn't over yet. For the same reason today isn't a miss before midnight.

## Goals

A goal is a weight and reps, or a body weight, within 3, 6 or 12 months. It says how far someone is and where an even pace would be
today. **It never says where they will end up**, because that turned out to be a guess that is mostly wrong.

Tested on one person's export of 77 weeks, for every lift with at least eight sessions, every four weeks. Strength is the best of the
last four sessions:

| After | Middle half of lifts | One in ten gained | Moments |
| --- | --- | --- | --- |
| 3 months | -4% to +8% | 18% or more | 414 |
| 6 months | -8% to +7% | 19% or more | 278 |
| 12 months | -6% to +9% | 25% or more | 70 |

- **Pace doesn't last.** Drawing the last three months on for another three was off by 11% (median of 257). Assuming that nothing changes
  was off by 6%, and taking only a quarter or half of the pace was worse than that too. Of the lifts that were growing, 17% got to where
  their line pointed after three months, and 9% after six.
- **What is a lot.** The dialog calls 8% a good step, as about one in four lifts gained that, and says so when it is more than the 18%
  that one in ten gained. The same for all three periods: the quarter hardly differs, and a year has too few moments to trust its 25%.
- **An even pace is a judgement.** It is a straight line from where someone was on the first day to the goal on the last. Nobody gets
  stronger like that, but it is easy to understand and to check. On the first day everyone is right on it, so nothing is said about pace.
- **Within 1 kg is on pace**, or within a quarter of the way for a goal of less than 4 kg. This is a guess. One rep more is worth about 1 kg
  on a lift of 35 kg and more on heavier ones, so a smaller difference says nothing. For a small goal 1 kg would be half of it.
- **Measured by estimate, reached by a real set.** Otherwise only the sessions at that weight would count on the way. The estimate goes
  back to a weight for the reps of the goal, as that is what people set.
- **A tip for a goal is the next target**, so the two never say something different.

The moments overlap and come from one person, and lifts that were dropped are not in it. So these numbers are a rough guide.

## Photos

None of this comes from research. It is how the owner wants it, or a judgement:

- **Once a week**, because everything else here goes by the week. Most weeks look the same as the one before, so the page starts with
  the first photo next to the last.
- **A fixed day is optional.** Then new ones are due on the photo day closest to a week after the last. So a day early or late
  doesn't shift the rhythm, and there are always four to ten days in between.
- **The mean weight of that week** stands next to the weight of the day, for the same reason as the line above.
- **Which muscles a pose shows** is a short list per side in `PhotoFacts`. For those muscles it says how many sets a week they got
  between the two photos. A muscle that got few is unlikely to look different, whatever the photo seems to show.
- **It never judges the photo itself.** Light, posture and time of day change more in a week than muscle does.

## Charts

- Red is worse. Better is black in Volt, lime in its dark mode, and blue in Plates. Checked for colour blindness, in dark mode too.
  Direction, sign or text always says the same thing.
- One axis per chart. Two measures get two charts.
- Every chart has a table behind the Table button.
- A spider web is good for its shape and bad for exact numbers. Its area means nothing, as it changes with the order of the
  spokes. So the numbers are next to it, and picking a muscle shows normal columns.

## Limits

- The studies report averages. Someone can do well on 6 sets or need 25.
- Muscle groups are guessed from the exercise name and can be changed per exercise.
- Estimates only compare within one exercise. Machines differ between gyms, so training elsewhere shows up as a jump or drop.
- Several of these studies were only read as an abstract, because the full text is not free.

[weakley]: https://pmc.ncbi.nlm.nih.gov/articles/PMC10432365/
[senna]: https://pmc.ncbi.nlm.nih.gov/articles/PMC3761475/
[plotkin]: https://pmc.ncbi.nlm.nih.gov/articles/PMC9528903/
[acsm]: https://doi.org/10.1249/MSS.0b013e3181915670
[marzagao]: https://arxiv.org/abs/2603.17495
[halperin]: https://pubmed.ncbi.nlm.nih.gov/34542869/
[pelland]: https://doi.org/10.1007/s40279-025-02344-w
[schoenfeld]: https://doi.org/10.1080/02640414.2016.1210197
[remmert]: https://doi.org/10.1007/s40279-026-02590-6
[lopez]: https://pmc.ncbi.nlm.nih.gov/articles/PMC8126497/
[continuum]: https://pmc.ncbi.nlm.nih.gov/articles/PMC7927075/
[rest]: https://pubmed.ncbi.nlm.nih.gov/39205815/
[deload]: https://pubmed.ncbi.nlm.nih.gov/38274324/
[garthe]: https://pubmed.ncbi.nlm.nih.gov/21896944/
[iraki]: https://pubmed.ncbi.nlm.nih.gov/31247944/
[hackers]: https://www.fourmilab.ch/hackdiet/
[ding]: https://pubmed.ncbi.nlm.nih.gov/40713949/
[zhou]: https://pmc.ncbi.nlm.nih.gov/articles/PMC5806006/
[adams]: https://pmc.ncbi.nlm.nih.gov/articles/PMC5372290/
[cadence]: https://pubmed.ncbi.nlm.nih.gov/29858465/
