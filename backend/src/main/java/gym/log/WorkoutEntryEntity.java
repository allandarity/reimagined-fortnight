package gym.log;

import gym.exercises.ExerciseEntity;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OrderColumn;
import jakarta.persistence.Table;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.hibernate.annotations.Fetch;
import org.hibernate.annotations.FetchMode;
import org.jspecify.annotations.Nullable;

/** One exercise within a workout. */
@Entity
@Table(name = "workout_entry")
@IdClass(WorkoutEntryEntity.Key.class)
class WorkoutEntryEntity {

    record Key(UUID workout, int position) {
    }

    @Id
    @ManyToOne(fetch = FetchType.LAZY)
    private WorkoutEntity workout;
    @Id
    private int position;
    @ManyToOne(fetch = FetchType.LAZY)
    private ExerciseEntity exercise;
    private @Nullable Integer supersetId;
    private @Nullable String notes;

    /** Whoever asks for the sets of one gets those of all workouts in the same query, instead of a query for each. */
    @ElementCollection
    @Fetch(FetchMode.SUBSELECT)
    @CollectionTable(name = "workout_set", joinColumns = {
            @JoinColumn(name = "workout_id", referencedColumnName = "workout_id"),
            @JoinColumn(name = "entry", referencedColumnName = "position")})
    @OrderColumn(name = "position")
    private List<LoggedSet> sets = new ArrayList<>();

    protected WorkoutEntryEntity() {
    }

    WorkoutEntryEntity(WorkoutEntity workout, int position) {
        this.workout = workout;
        this.position = position;
    }

    void update(Workout.Entry entry, ExerciseEntity exercise) {
        this.exercise = exercise;
        this.supersetId = entry.supersetId();
        this.notes = entry.notes();
        this.sets.clear();
        this.sets.addAll(entry.sets());
    }

    Workout.Entry toEntry() {
        return new Workout.Entry(exercise.name(), supersetId, notes, List.copyOf(sets));
    }
}
