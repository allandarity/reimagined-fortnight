-- Only plans that were set up by hand. Routines that follow from workout names are worked out when they are asked for.
CREATE TABLE routine (
    user_id uuid NOT NULL,
    -- Derived from the name, so a learned routine and the plan saved for it are the same one
    id      uuid NOT NULL,
    name    text NOT NULL,
    PRIMARY KEY (user_id, id)
);

CREATE TABLE routine_exercise (
    user_id     uuid NOT NULL,
    routine_id  uuid NOT NULL,
    position    int  NOT NULL,
    exercise_id uuid NOT NULL REFERENCES exercise,
    sets        int  NOT NULL CHECK (sets BETWEEN 1 AND 20),
    PRIMARY KEY (user_id, routine_id, position),
    FOREIGN KEY (user_id, routine_id) REFERENCES routine ON DELETE CASCADE
);

-- The name friends see. Only people who invite someone or accept an invite are in here.
CREATE TABLE person (
    user_id uuid PRIMARY KEY,
    name    text NOT NULL
);

CREATE TABLE friend_invite (
    token      text PRIMARY KEY,
    user_id    uuid        NOT NULL REFERENCES person,
    expires_at timestamptz NOT NULL
);
CREATE INDEX ON friend_invite (user_id);

-- Always two rows, one for each side
CREATE TABLE friendship (
    user_id   uuid        NOT NULL REFERENCES person,
    friend_id uuid        NOT NULL REFERENCES person,
    since     timestamptz NOT NULL,
    PRIMARY KEY (user_id, friend_id),
    CHECK (user_id <> friend_id)
);
