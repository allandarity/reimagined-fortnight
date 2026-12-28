package gym.routines;

import gym.exercises.ExerciseEntity;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Embeddable;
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
import java.util.Map;
import java.util.UUID;

/** A plan that was set up by hand. Routines that follow from workout names are worked out, not stored. */
@Entity
@Table(name = "routine")
@IdClass(RoutineEntity.Key.class)
public class RoutineEntity {

    record Key(UUID userId, UUID id) {
    }

    @Embeddable
    record Line(@ManyToOne(fetch = FetchType.LAZY) ExerciseEntity exercise, int sets) {
    }

    @Id
    @Column(name = "user_id")
    private UUID userId;
    /** Derived from the name, so a learned routine and the plan saved for it are the same one. */
    @Id
    private UUID id;
    private String name;

    @ElementCollection
    @CollectionTable(name = "routine_exercise", joinColumns = {
            @JoinColumn(name = "user_id", referencedColumnName = "user_id"),
            @JoinColumn(name = "routine_id", referencedColumnName = "id")})
    @OrderColumn(name = "position")
    private List<Line> plan = new ArrayList<>();

    protected RoutineEntity() {
    }

    /** @param exercises by name, with at least the ones in this plan */
    RoutineEntity(UUID userId, SavedRoutine routine, Map<String, ExerciseEntity> exercises) {
        this.userId = userId;
        this.id = routine.id();
        this.name = routine.name();
        routine.plan().forEach(planned -> plan.add(new Line(exercises.get(planned.exercise()), planned.sets())));
    }

    SavedRoutine toRoutine() {
        return new SavedRoutine(id, name,
                plan.stream().map(line -> new Routine.Planned(line.exercise.name(), line.sets)).toList());
    }
}
