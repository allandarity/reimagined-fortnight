package gym.exercises;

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
    public boolean isTrainedInSets() {
        return this != CARDIO && this != OTHER;
    }

    /**
     * Whether the weekly target makes sense. These small ones work along in nearly everything for legs, back or grip, more
     * than half a set can express, so a low number says little.
     */
    public boolean hasTarget() {
        return isTrainedInSets() && this != FOREARMS && this != LOWER_BACK && this != ADDUCTORS && this != ABDUCTORS;
    }
}
