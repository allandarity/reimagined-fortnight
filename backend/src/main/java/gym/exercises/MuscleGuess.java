package gym.exercises;

import static gym.exercises.MuscleGroup.*;

import java.util.List;
import java.util.regex.Pattern;

/**
 * Hevy's export has no muscle groups, so they are guessed from the exercise name. The first rule that matches wins, which
 * is why "leg curl" comes before "curl". People can correct a wrong guess, after which this is no longer used for them.
 */
public final class MuscleGuess {

    private record Rule(Pattern name, Muscles muscles) {
    }

    private static final List<Rule> RULES = List.of(
            rule("treadmill|bike|cycling|running|walking|swimming|rowing machine|elliptical|stair|jump rope|hiit|cardio",
                    Muscles.of(CARDIO)),
            rule("stretch|physio|yoga|mobility|warm.?up", Muscles.of(OTHER)),

            // Legs, before the upper body rules that share words such as curl, press, row and extension
            rule("calf|calves", Muscles.of(CALVES)),
            rule("adduct", Muscles.of(ADDUCTORS)),
            rule("abduct|lateral band walk|clamshell", Muscles.of(ABDUCTORS, GLUTES)),
            rule("leg curl|hamstring curl|nordic", Muscles.of(HAMSTRINGS)),
            rule("leg extension", Muscles.of(QUADS)),
            rule("romanian|stiff.?leg|straight leg dead|\\brdl\\b|good morning",
                    Muscles.of(HAMSTRINGS, GLUTES, LOWER_BACK)),
            rule("back extension|hyperextension", Muscles.of(LOWER_BACK, GLUTES, HAMSTRINGS)),
            rule("trap bar|sumo dead", Muscles.of(GLUTES, QUADS, HAMSTRINGS, LOWER_BACK)),
            rule("deadlift|dead lift", Muscles.of(HAMSTRINGS, GLUTES, LOWER_BACK, UPPER_BACK)),
            rule("hip thrust|glute|kettlebell swing|pull.?through", Muscles.of(GLUTES, HAMSTRINGS)),
            rule("squat|leg press|lunge|step.?up|split squat|box jump|sissy", Muscles.of(QUADS, GLUTES)),

            rule("crunch|sit.?up|plank|\\bab\\b|abs\\b|leg raise|knee raise|pallof|russian twist|woodchop|core",
                    Muscles.of(ABS)),

            // Arms
            rule("wrist|forearm|farmer|grip trainer", Muscles.of(FOREARMS)),
            rule("tricep|seated dip|bench dip|skull ?crusher|close.?grip bench|jm press", Muscles.of(TRICEPS)),
            rule("hammer curl|reverse curl", Muscles.of(BICEPS, FOREARMS)),
            rule("curl", Muscles.of(BICEPS)),

            // Shoulders
            rule("rear delt|reverse fly|face pull", Muscles.of(SHOULDERS, UPPER_BACK)),
            rule("lateral raise|front raise", Muscles.of(SHOULDERS)),
            rule("shoulder press|overhead press|military|arnold|push press|upright row",
                    Muscles.of(SHOULDERS, TRICEPS)),

            // Back
            rule("shrug", Muscles.of(UPPER_BACK)),
            rule("pull.?over|straight arm", Muscles.of(LATS)),
            rule("pull.?down|pull ?down|pull.?up|chin.?up", Muscles.of(LATS, BICEPS, UPPER_BACK)),
            rule("\\brow\\b|\\brows\\b", Muscles.of(UPPER_BACK, LATS, BICEPS)),

            // Chest
            rule("fly|flys|flies|crossover|pec deck|butterfly", Muscles.of(CHEST)),
            rule("bench press|chest press|push.?up|chest dip|\\bdips?\\b", Muscles.of(CHEST, TRICEPS, SHOULDERS)));

    private static final Muscles UNKNOWN = Muscles.of(OTHER);

    private MuscleGuess() {
    }

    public static Muscles forExercise(String name) {
        return RULES.stream().filter(rule -> rule.name.matcher(name).find()).findFirst()
                .map(Rule::muscles).orElse(UNKNOWN);
    }

    private static Rule rule(String pattern, Muscles muscles) {
        return new Rule(Pattern.compile(pattern, Pattern.CASE_INSENSITIVE), muscles);
    }
}
