CREATE TABLE padel_profiles (
  id text PRIMARY KEY,
  user_id text UNIQUE REFERENCES "user"(id) ON DELETE CASCADE,
  public_name text NOT NULL CHECK (char_length(public_name) BETWEEN 1 AND 70),
  declared_category smallint NOT NULL CHECK (declared_category BETWEEN 1 AND 9),
  is_sample boolean NOT NULL DEFAULT false,
  CHECK ((is_sample AND user_id IS NULL) OR (NOT is_sample AND user_id IS NOT NULL AND user_id = id))
);

CREATE TABLE padel_clubs (
  user_id text PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
  club_name text NOT NULL CHECK (char_length(club_name) BETWEEN 1 AND 100)
);

CREATE TABLE padel_votes (
  voter_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  player_id text NOT NULL REFERENCES padel_profiles(id) ON DELETE CASCADE,
  category smallint NOT NULL CHECK (category BETWEEN 1 AND 9),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (voter_id, player_id),
  CHECK (voter_id <> player_id)
);
CREATE INDEX padel_votes_player_idx ON padel_votes (player_id);

CREATE TABLE padel_tournaments (
  id text PRIMARY KEY,
  owner_id text REFERENCES padel_clubs(user_id),
  sample_club_name text,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100),
  location text NOT NULL CHECK (char_length(location) BETWEEN 1 AND 140),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 1200),
  starts_at timestamptz NOT NULL,
  category smallint NOT NULL CHECK (category BETWEEN 1 AND 9),
  modality text NOT NULL CHECK (modality IN ('Masculino', 'Femenino', 'Mixto')),
  capacity integer NOT NULL CHECK (capacity BETWEEN 2 AND 256),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed', 'completed', 'cancelled')),
  is_sample boolean NOT NULL DEFAULT false,
  CHECK ((is_sample AND owner_id IS NULL AND sample_club_name IS NOT NULL)
    OR (NOT is_sample AND owner_id IS NOT NULL AND sample_club_name IS NULL))
);
CREATE INDEX padel_tournaments_owner_idx ON padel_tournaments (owner_id);

CREATE TABLE padel_entries (
  tournament_id text NOT NULL REFERENCES padel_tournaments(id) ON DELETE CASCADE,
  player_id text NOT NULL REFERENCES padel_profiles(id) ON DELETE CASCADE,
  place integer CHECK (place > 0),
  PRIMARY KEY (tournament_id, player_id)
);
CREATE INDEX padel_entries_player_idx ON padel_entries (player_id);

CREATE VIEW padel_category_stats AS
SELECT profile.id,
       count(vote.category)::integer AS votes_received,
       round(percentile_cont(0.5) WITHIN GROUP (ORDER BY vote.category)::numeric)::smallint AS suggested_category
FROM padel_profiles profile
LEFT JOIN padel_votes vote ON vote.player_id = profile.id
  AND (vote.category >= 8) = (profile.declared_category >= 8)
GROUP BY profile.id;
