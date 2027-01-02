-- L'Arène : la ceinture de chaque groupe, le pari de tout le groupe, et le quitte ou double.
-- Un groupe sans ligne n'a pas de champion : la prochaine victoire prend la ceinture.
CREATE TABLE belts (
  group_id TEXT PRIMARY KEY REFERENCES groups(id) ON DELETE CASCADE,
  holder_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  since INTEGER NOT NULL,
  defended_at INTEGER NOT NULL,
  defenses INTEGER NOT NULL DEFAULT 0,
  refused INTEGER NOT NULL DEFAULT 0,
  victim_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  hat TEXT,
  photo TEXT,
  photo_at INTEGER
) STRICT;
CREATE INDEX belts_holder ON belts(holder_id);

-- stamp : la marque du dernier passage, pour que la ceinture ne bouge qu'avec le pari. crown : ce que ce pari a fait de la ceinture. erased : la dette jouée à quitte ou double est effacée
ALTER TABLE bets ADD COLUMN stamp TEXT;
ALTER TABLE bets ADD COLUMN crown TEXT;
ALTER TABLE bets ADD COLUMN erased INTEGER NOT NULL DEFAULT 0;
ALTER TABLE bets ADD COLUMN double_of TEXT REFERENCES debts(id) ON DELETE SET NULL;
CREATE INDEX bets_double ON bets(double_of);

-- Une question au groupe : chacun choisit oui ou non, puis dit ce qui s'est passé
CREATE TABLE polls (
  id TEXT PRIMARY KEY,
  group_id TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  from_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  euros INTEGER,
  thing TEXT,
  ends_on TEXT NOT NULL,
  state TEXT NOT NULL,
  answer INTEGER,
  nudges INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
) STRICT;
CREATE INDEX polls_group ON polls(group_id);
CREATE INDEX polls_state ON polls(state, ends_on);

CREATE TABLE sides (
  poll_id TEXT NOT NULL REFERENCES polls(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  yes INTEGER NOT NULL,
  says INTEGER,
  joined_at INTEGER NOT NULL,
  PRIMARY KEY (poll_id, user_id)
) STRICT;
CREATE INDEX sides_user ON sides(user_id);
