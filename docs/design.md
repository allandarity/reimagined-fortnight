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
6. **A row opens for the rest** (`PlanRows`, `RoutineSheet`). Closed it has every set to do and the volume to beat.
7. **The page is darker than its panels**, so they need no borders.
8. **How to read something is behind a question mark** (`help`). A `note` is for a fact about your own numbers.
9. **Colour goes on whole surfaces**, and always means the same: the menu, the page you are on, what you picked (`picked`) and what to do
   next (`next-up`). Nothing else gets a filled colour, or these stop standing out.
10. **A page shows up in one piece.** What a card above something else needs goes in `waitFor` of `QueryView`. Otherwise it comes in
    later and pushes down what someone is reading.

What you picked is in the address (`?view=`), so the back button, a refresh and a link keep it.

## The colours

People choose in the account menu, and the browser remembers it. Both are in `web/src/colours.css`, each for light and dark.

- **Volt**, the one you start with: acid lime and black. Lime is the menu and what to do next, black is what you picked.
- **Plates**: the menu, the page and what you picked have the colour of a competition plate, so you know where you are. Blue is the week and
  muscles, green workouts, weight and steps, yellow exercises and friends, red routines and photos. What to do next is black, and white in dark mode.
  Charts don't take the colour of the page, as red would then no longer mean worse.

Goals have the second colour of the charts, violet in Volt and orange in Plates. On Compare it is for a
friend, and that page shows no goals.

Tints of one dark design were tried first and were too much alike. They are not blended into one, as a colour would then mean two things.

## Where things went

| Page | Tiles or list | Beside it |
| --- | --- | --- |
| Week | Lifts up, volume, sets, muscles, effort, records | What to improve, the next routine |
| Exercise | Estimated 1RM, volume, heaviest set, sets, effort, sessions with records and the calendar | Size or strength, next target |
| Exercises | Every lift by muscle. Nothing picked shows all muscles, a muscle shows its lifts, a lift shows everything its own page has | |
| Routines | A list of routines and next week. The one you pick has a box for every set, coloured when it differs from last time, and its volume with this plan next to the last six times | |
| Routine | The plan, lifts up, volume, sets, duration, how often | What to improve |
| Workout | A list of its exercises. The whole workout has tiles for lifts up, targets hit, volume, sets, effort, duration | |
| Workouts | The list itself, lifts up per routine, volume, sets, time, the last year | |
| Compare | Each number with your friend's under it, lifts in common | |
| Goals | A tile for each lift and for body weight, with the goal that is due first. Behind it are all goals of that lift, and the chart under them has the whole width. There can be more than six, as this is the only place to change them | The next target of that lift, and other goals that are behind |
| Steps | Days at the goal, average a day, lowest weekday. Filling in a day is above them, as that is what people come for | What to improve |
| Photos | The two photos with a row of all of them, instead of tiles: they are what someone came for, so on a phone they come first | Weight and training in both weeks, sets in between |

Muscles and body weight only got the new look. They were short already.

## What it costs

- It is made for a wide screen. On a phone the list and the panel are under each other, so it takes more scrolling and picking.
- Only one chart at a time is in sight. Volume and strength of a lift can't be compared at a glance.
- Tiles all look equally important, whatever they say. Only what to improve tells you where to look.
- The bar on the left costs width. Between a phone and a laptop it shrinks to icons with their names under them.
