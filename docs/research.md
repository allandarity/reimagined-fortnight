# How to show gym data so that it leads to progress

What the research says about feedback, strength estimates and training volume, and what this app does with it. The rules
themselves are in `backend/src/main/java/gym/domain`.

## In short

| Question a lifter has | Shown as | Where |
| --- | --- | --- |
| Was this week better than last time? | One number (12 of 28 lifts), then a bar per lift | Week |
| What do I do next session? | A weight and reps per lift, those ready for more weight first | Week, Routines, after an upload |
| Is this lift going anywhere? | Dots per session with a median line, and one word: climbing, holding, slipping | Exercises |
| Am I doing enough for each muscle? | A spider web of sets per muscle with the 10–20 band, then week by week for one muscle | Muscles, Week |
| Why is this lift stuck? | One thing to try, with the number it is based on | Exercises, and wherever the lift shows up |
| What should next week look like? | The usual routines on the usual days, with sets moved to where they are needed | Routines |
| Which workouts go well? | Share of lifts that beat last time, per routine | Workouts |
| At which reps do I have room? | Heaviest weight for 1–12 reps, last 90 days against all time | Exercise |
| Did I do better than last time, set by set? | This time next to the time before, per set | Workout |
| Whose turn is it, and what is in it? | The routine done longest ago, with a target per exercise | Week, Routines |
| How do I compare with a friend? | Both on one scale, and progress since the start of the period | Friends |
| Is my weight really changing? | Weigh-ins as dots behind a smoothed line, plus kg per week | Weight |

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
2. **Add a set**, when its main muscle gets under 10 a week. See above.
3. **Do it earlier**, when it usually comes fifth or later. Strength grows most in what is done first, muscle size does not care
   ([Nunes et al. 2021][nunes], 11 studies). In the export this was built with, the first five exercises beat last time 54% of the
   time, and later ones 48%.
4. **Leave a rep in the tank**, when sets average RPE 9.5 or more. How close a set gets to failure matters little for strength.
   It does matter for muscle growth ([Robinson et al. 2024][robinson]), so the advice is to save it for the last set.
5. **Other reps for a few weeks**, when nothing stands out. That is a guess, and the page says so.

What it leaves out is on purpose. Rest days, weekday and length of the workout made no clear difference in that export.

**Next week** has the median number of workouts of the last eight weeks, on the days trained most, with the routines in turn. Muscles
under 10 sets get one set more per exercise, at most two per workout and a tenth in total. Muscles above 20 give some up. Forearms,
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

## Charts

- Blue is better and red is worse, checked for colour blindness and in dark mode. Direction, sign or text always says the
  same thing.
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
[nunes]: https://pubmed.ncbi.nlm.nih.gov/32077380/
[robinson]: https://rke.abertay.ac.uk/en/publications/exploring-the-dose-response-relationship-between-estimated-resist/
[garthe]: https://pubmed.ncbi.nlm.nih.gov/21896944/
[iraki]: https://pubmed.ncbi.nlm.nih.gov/31247944/
[hackers]: https://www.fourmilab.ch/hackdiet/
