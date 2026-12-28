package gym.log;

import gym.exercises.ExerciseEntity;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** A workout in the database. Everything that is worked out uses {@link Workout}, which can't change what was logged. */
@Entity
@Table(name = "workout")
public class WorkoutEntity {

    @Id
    @GeneratedValue
    private UUID id;
    private UUID userId;
    private String title;
    private @Nullable String description;
    private LocalDateTime startedAt;
    private LocalDateTime endedAt;

    @OneToMany(mappedBy = "workout", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("position")
    private List<WorkoutEntryEntity> entries = new ArrayList<>();

    protected WorkoutEntity() {
    }

    /** @param exercises by name, with at least the ones in this workout */
    public WorkoutEntity(UUID userId, Workout workout, Map<String, ExerciseEntity> exercises) {
        this.userId = userId;
        this.startedAt = workout.startedAt();
        update(workout, exercises);
    }

    /** Takes over what was edited in Hevy. The id stays the same, so that links to the workout keep working. */
    public final void update(Workout workout, Map<String, ExerciseEntity> exercises) {
        title = workout.title();
        description = workout.description();
        endedAt = workout.endedAt();
        while (entries.size() > workout.entries().size()) {
            entries.removeLast();
        }
        for (int position = 0; position < workout.entries().size(); position++) {
            if (position == entries.size()) {
                entries.add(new WorkoutEntryEntity(this, position));
            }
            Workout.Entry entry = workout.entries().get(position);
            entries.get(position).update(entry, exercises.get(entry.exerciseName()));
        }
    }

    public UUID id() {
        return id;
    }

    public LocalDateTime startedAt() {
        return startedAt;
    }

    public Workout toWorkout() {
        return new Workout(title, description, startedAt, endedAt,
                entries.stream().map(WorkoutEntryEntity::toEntry).toList());
    }
}
