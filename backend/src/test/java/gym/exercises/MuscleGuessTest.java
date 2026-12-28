package gym.exercises;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

class MuscleGuessTest {

    private static MuscleGroup main(String name) {
        return MuscleGuess.forExercise(name).primary();
    }

    /** Names as Hevy has them, with the muscle they are for. */
    @ParameterizedTest
    @CsvSource(textBlock = """
            Bench Press (Barbell),                    CHEST
            Incline Bench Press (Dumbbell),           CHEST
            Floor Press (Barbell),                    CHEST
            Chest Fly (Machine),                      CHEST
            Butterfly (Pec Deck),                     CHEST
            Seated Chest Flys (Cable),                CHEST
            Push Up,                                  CHEST
            Chest Dip (Weighted),                     CHEST
            Bench Press - Close Grip (Barbell),       TRICEPS
            Close Grip Bench Press,                   TRICEPS
            Triceps Pushdown,                         TRICEPS
            Triceps Dip,                              TRICEPS
            Skullcrusher (Barbell),                   TRICEPS
            Seated Dip Machine,                       TRICEPS
            Overhead Triceps Extension (Cable),       TRICEPS
            Overhead Press (Barbell),                 SHOULDERS
            Iso Lateral Shoulder Press,               SHOULDERS
            Handstand Push Up,                        SHOULDERS
            Pike Pushup,                              SHOULDERS
            Single Arm Landmine Press (Barbell),      SHOULDERS
            Single Arm Lateral Raise (Cable),         SHOULDERS
            Rear Delt Reverse Fly (Machine),          SHOULDERS
            Upright Row (Barbell),                    SHOULDERS
            Face Pull,                                SHOULDERS
            Lat Pulldown - Close Grip (Cable),        LATS
            Pull Up (Assisted),                       LATS
            Rope Straight Arm Pulldown,               LATS
            Iso-Lateral High Row (Machine),           UPPER_BACK
            T Bar Row,                                UPPER_BACK
            Chest Supported Incline Row (Dumbbell),   UPPER_BACK
            Shrug (Dumbbell),                         UPPER_BACK
            Preacher Curl (Machine),                  BICEPS
            Behind the Back Curl (Cable),             BICEPS
            Hammer Curl (Dumbbell),                   BICEPS
            Seated Palms Up Wrist Curl,               FOREARMS
            Farmers Walk,                             FOREARMS
            Hanging Knee Raise,                       ABS
            Crunch (Machine),                         ABS
            Bicycle Crunch,                           ABS
            Ab Wheel,                                 ABS
            Toes to Bar,                              ABS
            Side Bend (Dumbbell),                     ABS
            Back Extension (Weighted Hyperextension), LOWER_BACK
            Hip Thrust (Machine),                     GLUTES
            Glute Kickback (Machine),                 GLUTES
            Sumo Deadlift,                            GLUTES
            Squat (Barbell),                          QUADS
            Walking Lunge (Dumbbell),                 QUADS
            Single Leg Press (Machine),               QUADS
            Single Leg Extensions,                    QUADS
            Dumbbell Step Up,                         QUADS
            Wall Sit,                                 QUADS
            Romanian Deadlift (Barbell),              HAMSTRINGS
            Single Leg Romanian Deadlift (Dumbbell),  HAMSTRINGS
            Lying Leg Curl (Machine),                 HAMSTRINGS
            Glute Ham Raise,                          HAMSTRINGS
            Hip Adduction (Machine),                  ADDUCTORS
            Hip Abduction (Machine),                  ABDUCTORS
            Lateral Band Walks,                       ABDUCTORS
            Lateral Leg Raises,                       ABDUCTORS
            Seated Calf Raise,                        CALVES
            Calf Press (Machine),                     CALVES
            Treadmill,                                CARDIO
            Walking,                                  CARDIO
            Rowing Machine,                           CARDIO
            Air Bike,                                 CARDIO
            Stair Machine (Floors),                   CARDIO
            Lying Neck Curls,                         OTHER
            Stretching,                               OTHER
            """)
    void forExercise_nameFromHevy_returnsItsMainMuscle(String name, MuscleGroup muscle) {
        assertThat(main(name)).isEqualTo(muscle);
    }

    @Test
    void forExercise_compoundLift_returnsTheMusclesThatAssist() {
        assertThat(MuscleGuess.forExercise("Bench Press (Barbell)").secondary())
                .containsExactly(MuscleGroup.TRICEPS, MuscleGroup.SHOULDERS);
        assertThat(MuscleGuess.forExercise("Upright Row (Barbell)").secondary())
                .as("a pull, so no triceps").doesNotContain(MuscleGroup.TRICEPS);
    }

    @ParameterizedTest
    @ValueSource(strings = {"bench press", "BENCH  PRESS", "Bench-Press", "Paused bench presses", "Bankdrücken / Bench Press"})
    void forExercise_otherCapitalsPunctuationOrPlurals_returnsTheSameMuscle(String name) {
        assertThat(main(name)).isEqualTo(MuscleGroup.CHEST);
    }

    @ParameterizedTest
    @ValueSource(strings = {"Physio Exercise 1", "Something new", "", "🏋️"})
    void forExercise_unknownName_returnsOther(String name) {
        assertThat(MuscleGuess.forExercise(name)).isEqualTo(new Muscles(MuscleGroup.OTHER, List.of()));
    }

    @ParameterizedTest
    @ValueSource(strings = {"curl,BICEP", "curl", "curl,,"})
    void rule_invalidLine_throwsWithTheLineNumber(String line) {
        assertThatThrownBy(() -> MuscleGuess.rule(line, 12)).isInstanceOf(IllegalStateException.class)
                .hasMessageStartingWith("Line 12 of /muscles.csv").hasMessageEndingWith(line);
    }
}
