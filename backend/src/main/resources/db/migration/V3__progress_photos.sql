-- The images are in here as well, so there is one thing to back up. The web app scales them down first: a photo is some
-- 300 kB, so three a week come to about 50 MB a year.
CREATE TABLE progress_photo (
    user_id     uuid  NOT NULL,
    taken_on    date  NOT NULL,
    pose        text  NOT NULL,
    full_image  bytea NOT NULL,
    small_image bytea NOT NULL,
    PRIMARY KEY (user_id, taken_on, pose)
);
-- A JPEG doesn't get any smaller, so don't let Postgres try
ALTER TABLE progress_photo ALTER COLUMN full_image SET STORAGE EXTERNAL, ALTER COLUMN small_image SET STORAGE EXTERNAL;
