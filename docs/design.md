# The design: a control panel

**The idea.** The pages were hard to read because everything was on them at once, under each other. Here a page is a panel that stays in
place: its numbers are tiles, and one large panel shows what is behind the number you pick. You look at the numbers first and only
dig where one of them asks for it.

## The rules

1. **A page is numbers with one large panel** (`Cockpit`). At most six tiles. A tile has a number, what to hold it against, and
   where it fits the shape of it over time.
2. **Everything about a number is behind that number.** A new chart goes under the tile it explains, not below the page. When it
   explains none of them, ask what it is for.
3. **Things to pick from are a list beside what you picked** (`Browse`): exercises, routines, the exercises of a workout. The list
   scrolls by itself and stays where you left it. What you pick is complete there. A button to "everything about it" was tried and hid what
   matters. The tile stays picked when you go to the next in the list, so you can go down the list comparing one number.
4. **What to do is always in sight.** What to improve, the next target and the next routine are beside the panel (`WithRail`). On a phone
   they come first.
5. **Cards next to each other are as high as each other** when they are of the same kind, like the next target and what to improve.
6. **A row opens for the rest** (`PlanRows`). Closed it has what to do and the volume to beat.
7. **The page is darker than its panels**, so they need no borders. Blue is for what is picked and what went well.
8. **How to read something is behind a question mark** (`help`). A `note` is for a fact about your own numbers.

What you picked is in the address (`?view=`), so the back button, a refresh and a link keep it.

## Where things went

| Page | Tiles or list | Beside it |
| --- | --- | --- |
| Week | Lifts up, volume, sets, muscles, effort, records | What to improve, the next routine |
| Exercise | Estimated 1RM, volume, heaviest set, sets, effort, sessions with records and the calendar | Next target, advice |
| Exercises | Every lift by muscle. Nothing picked shows all muscles, a muscle shows its lifts, a lift shows everything its own page has | |
| Routines | A list of routines and next week, with the plan of the one you pick | |
| Routine | The plan, lifts up, volume, sets, duration, how often | What to improve |
| Workout | A list of its exercises. The whole workout has tiles for lifts up, volume, sets, effort, duration | |
| Workouts | The list itself, lifts up per routine, volume, sets, time, the last year | |
| Compare | Each number with your friend's under it, lifts in common, body weight | |

Muscles and body weight only got the new look. They were short already.

## What it costs

- It is made for a wide screen. On a phone the list and the panel are under each other, so it takes more scrolling and picking.
- Only one chart at a time is in sight. Volume and strength of a lift can't be compared at a glance.
- Tiles all look equally important, whatever they say. Only what to improve tells you where to look.
- The bar on the left costs width. Between a phone and a laptop it shrinks to icons with their names under them.
