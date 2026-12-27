# How to show gym data so that it leads to progress

What the research says about feedback, strength estimates and training volume, and what this app does with it. The rules
themselves are in `backend/src/main/java/gym`, by topic.

## In short

| Question a lifter has | Shown as | Where |
| --- | --- | --- |
| Was this week better than last time? | One number (12 of 28 lifts), then a bar per lift | Week |
| What do I do next session? | A weight and reps per lift, those ready for more weight first | Week, Routines, after an upload |
| Is this lift going anywhere? | Dots per session with a median line, and one word: climbing, holding, slipping | Exercises |
| Am I doing enough for each muscle? | A spider web of sets per muscle with the 10–20 band, then week by week for one muscle | Muscles, Week |
| Why is this lift stuck? | One thing to try, with the number it is based on | Exercises, Routines, and wherever the lift shows up |
| What should next week look like? | The usual routines on the usual days, with sets moved to where they are needed | Routines |
| Which workouts go well? | Share of lifts that beat last time, per routine | Workouts |
| At which reps do I have room? | Heaviest weight for 1–12 reps, last 90 days against all time | Exercise |
| Did I do better than last time, set by set? | This time next to the time before, per set | Workout |
| How much did I lift, and what changed? | Volume against the time before and the four weeks before, split into sets, reps and weight | Exercises, Routines, Workout, Week |
| Could that set have been better? | Sets at RPE 10 held against the sets after them | Workout, each exercise |
| Is more work paying off? | A map of strength against volume | Exercises |
| Whose turn is it, and what is in it? | The routine done longest ago, with a target per exercise | Week, Routines |
| How do I compare with a friend? | Both on one scale, and progress since the start of the period | Friends |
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

That is double progression, which is what the next target does:

1. Same weight, one more rep per set, until every set reaches the top of the rep range.
2. Then the next weight. Preferably one used before, because machines have odd stacks, otherwise about 5% more.
3. Aim for as many reps at the new weight as match the last estimated 1RM. Going back to the bottom of the range would
   often be a step down.

The range comes from the last five sessions (3–5, 5–8, 8–12 or 12–20), leaving out drop sets, or is set per exercise. After
one light day (more than 10% under the usual) the target builds on the session before it. A second one in a row counts as
the new normal.

## Estimated 1RM: useful for the trend, not as a promise

- **Formula.** Epley, `weight × (1 + reps / 30)`. The common formulas do about equally well, and all get worse above roughly
  ten reps ([Marzagao 2026][marzagao], a preprint). So there is no estimate above 12 reps.
- **No correction for RPE.** People underestimate how many reps they had left by about one ([Halperin et al.
  2022][halperin]). More importantly, a correction makes strength appear to jump on the day someone starts logging RPE.
- **A trend instead of single days.** In the export this was built with, the estimate changed by 2.5% (median) from one
  session to the next. So a trend is the median of the last three sessions against the three before, and changes within 2.5%
  count as holding.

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

Every page says what could be better, in the same card. Only what the log can show and research supports.

A lift is stuck when it is slipping, or holding without a best in six sessions. It gets one thing to try, the first that
applies, because changing everything at once teaches nothing:

1. **Train it more often**, when it comes back after 11 days or more. More often a week clearly helps strength ([Pelland et al.
   2026][pelland]).
2. **One more rep on the first set**, when half or more of its sets at RPE 10 had a rep left. See below.
3. **Get the volume back**, when it gets at least 15% less than in the four weeks before.
4. **Don't add more sets yet**, when it gets at least 15% more and is stuck anyway. That is a judgement, not a finding: strength
   can take longer than four weeks to follow, and piling on more hides whether it did.
5. **Add a set**, when its main muscle gets under 10 a week. See above.
6. **Rest longer**, when the second set has a quarter fewer reps than the first at the same weight. Three minutes keep more reps
   than one, and gave more strength and growth in trained men ([Schoenfeld et al. 2016][rest], 21 people). For muscle size other
   studies found less of a difference.
7. **Other reps for a few weeks**, when effort, rest and volume all look fine. That is a guess, and the page says so.

Two earlier tips are gone. "Do it earlier in the workout" was true for strength but no help, as something has to come last. "Leave
a rep in the tank" believed the logged RPE, which turned out to be the wrong question.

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
that comes back within the week is the same each time, so it has to be set up once. Lifts that just got more volume get no more. Forearms,
lower back, adductors and abductors have no target, as they work along in most exercises.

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
[plotkin]: https://pmc.ncbi.nlm.nih.gov/articles/PMC9528903/
[acsm]: https://doi.org/10.1249/MSS.0b013e3181915670
[marzagao]: https://arxiv.org/abs/2603.17495
[halperin]: https://pubmed.ncbi.nlm.nih.gov/34542869/
[pelland]: https://doi.org/10.1007/s40279-025-02344-w
[schoenfeld]: https://doi.org/10.1080/02640414.2016.1210197
[remmert]: https://doi.org/10.1007/s40279-026-02590-6
[rest]: https://pubmed.ncbi.nlm.nih.gov/26605807/
[garthe]: https://pubmed.ncbi.nlm.nih.gov/21896944/
[iraki]: https://pubmed.ncbi.nlm.nih.gov/31247944/
[hackers]: https://www.fourmilab.ch/hackdiet/
