-- user_id is the subject of the Keycloak account. Accounts live in Keycloak, so there is no user table.

CREATE TABLE exercise (
    id                uuid PRIMARY KEY,
    user_id           uuid   NOT NULL,
    name              text   NOT NULL,
    -- Null while the muscle groups are guessed from the name
    primary_muscle    text,
    secondary_muscles text[] NOT NULL DEFAULT '{}',
    -- Null while the rep range is derived from recent sets
    rep_range_min     int,
    rep_range_max     int,
    UNIQUE (user_id, name),
    CHECK ((rep_range_min IS NULL) = (rep_range_max IS NULL)),
    CHECK (rep_range_min BETWEEN 1 AND rep_range_max)
);

CREATE TABLE workout (
    id          uuid PRIMARY KEY,
    user_id     uuid      NOT NULL,
    title       text      NOT NULL,
    description text,
    -- Wall clock time of the person training: exports carry no time zone
    started_at  timestamp NOT NULL,
    ended_at    timestamp NOT NULL,
    -- This is how an import recognises a workout it already has
    UNIQUE (user_id, started_at)
);

-- One exercise within a workout
CREATE TABLE workout_entry (
    workout_id  uuid NOT NULL REFERENCES workout ON DELETE CASCADE,
    position    int  NOT NULL,
    exercise_id uuid NOT NULL REFERENCES exercise,
    superset_id int,
    notes       text,
    PRIMARY KEY (workout_id, position)
);
CREATE INDEX ON workout_entry (exercise_id);

-- Double precision keeps numbers exactly as exported, so that an unchanged workout compares as unchanged
CREATE TABLE workout_set (
    workout_id       uuid NOT NULL,
    entry            int  NOT NULL,
    position         int  NOT NULL,
    type             text NOT NULL,
    weight_kg        double precision,
    reps             int,
    distance_km      double precision,
    duration_seconds int,
    rpe              double precision,
    PRIMARY KEY (workout_id, entry, position),
    FOREIGN KEY (workout_id, entry) REFERENCES workout_entry ON DELETE CASCADE
);

CREATE TABLE workout_import (
    id                 uuid PRIMARY KEY,
    user_id            uuid        NOT NULL,
    file_name          text        NOT NULL,
    imported_at        timestamptz NOT NULL,
    rows_read          int         NOT NULL,
    workouts_added     int         NOT NULL,
    workouts_updated   int         NOT NULL,
    workouts_unchanged int         NOT NULL,
    rows_rejected      int         NOT NULL
);
CREATE INDEX ON workout_import (user_id, imported_at DESC);

CREATE TABLE body_weight (
    user_id     uuid             NOT NULL,
    measured_on date             NOT NULL,
    weight_kg   double precision NOT NULL,
    PRIMARY KEY (user_id, measured_on)
);
