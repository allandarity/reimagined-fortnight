CREATE TABLE daily_steps (
    user_id   uuid NOT NULL,
    walked_on date NOT NULL,
    steps     int  NOT NULL CHECK (steps >= 0),
    PRIMARY KEY (user_id, walked_on)
);

-- A new goal gets a row of its own, so the days before it are still held against the goal of that time
CREATE TABLE step_goal (
    user_id   uuid NOT NULL,
    starts_on date NOT NULL,
    steps     int  NOT NULL CHECK (steps > 0),
    PRIMARY KEY (user_id, starts_on)
);
