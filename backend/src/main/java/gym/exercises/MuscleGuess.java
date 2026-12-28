package gym.exercises;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.NoSuchElementException;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * Hevy's export has no muscle groups, so they are guessed from the exercise name with the table in muscles.csv. A guess is
 * never stored: a better table applies to every exercise that is already there, except where people corrected it.
 */
public final class MuscleGuess {

    private static final String TABLE = "/muscles.csv";
    private static final Muscles UNKNOWN = new Muscles(MuscleGroup.OTHER, List.of());
    private static final List<Rule> RULES = read();

    /** @param words that all have to be in the name, in any order */
    private record Rule(Set<String> words, Muscles muscles) {
    }

    private MuscleGuess() {
    }

    public static Muscles forExercise(String name) {
        Set<String> words = words(name);
        return RULES.stream().filter(rule -> words.containsAll(rule.words)).findFirst().map(Rule::muscles)
                .orElse(UNKNOWN);
    }

    /** "Chest Flys (Machine)" becomes chest, fly and machine. */
    private static Set<String> words(String text) {
        return Stream.of(text.toLowerCase(Locale.ROOT).split("[^\\p{L}\\p{N}]+")).filter(word -> !word.isEmpty())
                .map(MuscleGuess::singular).collect(Collectors.toSet());
    }

    private static String singular(String word) {
        if (word.endsWith("sses") || word.endsWith("ches")) {
            return word.substring(0, word.length() - 2);
        }
        return word.length() > 2 && word.endsWith("s") && !word.endsWith("ss") ? word.substring(0, word.length() - 1)
                : word;
    }

    private static List<Rule> read() {
        try (var table = new BufferedReader(new InputStreamReader(
                MuscleGuess.class.getResourceAsStream(TABLE), StandardCharsets.UTF_8))) {
            List<Rule> rules = new ArrayList<>();
            boolean header = true;
            int number = 0;
            for (String line = table.readLine(); line != null; line = table.readLine()) {
                number++;
                if (line.isBlank() || line.startsWith("#")) {
                    continue;
                }
                if (!header) {
                    rules.add(rule(line, number));
                }
                header = false;
            }
            return rules;
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /** Fails on a typo, because a line that is quietly skipped would only show up as odd numbers of sets. */
    static Rule rule(String line, int number) {
        List<String> cells = Stream.of(line.split(",")).map(String::strip).filter(cell -> !cell.isEmpty()).toList();
        try {
            List<MuscleGroup> muscles = cells.stream().skip(1).map(MuscleGroup::valueOf).toList();
            return new Rule(words(cells.getFirst()), new Muscles(muscles.getFirst(), muscles.stream().skip(1).toList()));
        } catch (IllegalArgumentException | NoSuchElementException e) {
            throw new IllegalStateException("Line %d of %s has to be words, a main muscle and the ones that assist: %s"
                    .formatted(number, TABLE, line), e);
        }
    }
}
