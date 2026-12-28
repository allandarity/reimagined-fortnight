package gym.exercises;

import jakarta.persistence.AttributeOverride;
import jakarta.persistence.Column;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** Everyone has their own exercises, because the names are free and the settings are personal. */
@Entity
@Table(name = "exercise")
public class ExerciseEntity {

    @Id
    @GeneratedValue
    private UUID id;
    private UUID userId;
    private String name;

    /** Null while the muscles are guessed. A guess isn't stored, so that a better one applies right away. */
    @Enumerated(EnumType.STRING)
    private @Nullable MuscleGroup primaryMuscle;
    @Enumerated(EnumType.STRING)
    private List<MuscleGroup> secondaryMuscles = List.of();

    /** Null while the range is derived from recent sets. */
    @Embedded
    @AttributeOverride(name = "min", column = @Column(name = "rep_range_min"))
    @AttributeOverride(name = "max", column = @Column(name = "rep_range_max"))
    private @Nullable RepRange repRange;

    protected ExerciseEntity() {
    }

    public ExerciseEntity(UUID userId, String name) {
        this.userId = userId;
        this.name = name;
    }

    public String name() {
        return name;
    }

    /**
     * @param muscles the guess when someone leaves them as they are, for example to set only a rep range
     * @param repRange null to go back to the range derived from recent sets
     */
    public void update(Muscles muscles, @Nullable RepRange repRange) {
        boolean guessed = muscles.equals(MuscleGuess.forExercise(name));
        this.primaryMuscle = guessed ? null : muscles.primary();
        this.secondaryMuscles = guessed ? List.of() : muscles.secondary();
        this.repRange = repRange;
    }

    public Exercise toExercise() {
        boolean custom = primaryMuscle != null;
        return new Exercise(id, name,
                custom ? new Muscles(primaryMuscle, secondaryMuscles) : MuscleGuess.forExercise(name), custom, repRange);
    }
}
