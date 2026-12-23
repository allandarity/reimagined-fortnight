package gym.domain;

public enum MuscleGroup {
    CHEST,
    SHOULDERS,
    TRICEPS,
    LATS,
    UPPER_BACK,
    BICEPS,
    FOREARMS,
    ABS,
    LOWER_BACK,
    GLUTES,
    QUADS,
    HAMSTRINGS,
    ADDUCTORS,
    ABDUCTORS,
    CALVES,
    CARDIO,
    OTHER;

    /** Cardio and exercises we can't place don't belong in a comparison of weekly sets. */
    boolean isTrainedInSets() {
        return this != CARDIO && this != OTHER;
    }
}
