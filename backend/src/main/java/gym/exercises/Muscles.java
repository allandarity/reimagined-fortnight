package gym.exercises;

import java.util.List;

/** The main mover, which gets a full set, and the muscles that assist, which get half a set each. */
public record Muscles(MuscleGroup primary, List<MuscleGroup> secondary) {

    private static final double ASSISTING_SET = 0.5;

    public Muscles {
        secondary = secondary.stream().distinct().filter(muscle -> muscle != primary).toList();
    }

    static Muscles of(MuscleGroup primary, MuscleGroup... secondary) {
        return new Muscles(primary, List.of(secondary));
    }

    public double shareOfSet(MuscleGroup muscle) {
        if (muscle == primary) {
            return 1;
        }
        return secondary.contains(muscle) ? ASSISTING_SET : 0;
    }
}
