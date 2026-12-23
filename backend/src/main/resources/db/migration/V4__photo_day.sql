-- The day of the week someone picked for new photos. Whoever has no fixed day isn't in here.
CREATE TABLE photo_day (
    user_id uuid PRIMARY KEY,
    weekday text NOT NULL
);
