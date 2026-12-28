-- What someone wants to lift or weigh three, six or twelve months from the day they start. How far they are is worked out.
CREATE TABLE goal (
    id          uuid PRIMARY KEY,
    user_id     uuid             NOT NULL,
    -- Null for a goal for body weight
    exercise_id uuid REFERENCES exercise,
    weight_kg   double precision NOT NULL,
    -- Null for body weight
    reps        int,
    months      int              NOT NULL,
    starts_on   date             NOT NULL,
    CHECK ((exercise_id IS NULL) = (reps IS NULL)),
    -- One for each period, so a new one takes the place of the old one
    UNIQUE NULLS NOT DISTINCT (user_id, exercise_id, months)
);
