-- Les paris entre amis et ce qu'ils se doivent. Ce sont les seuls montants que le serveur connaît : jamais un placement, jamais un patrimoine.
CREATE TABLE bets (
  id TEXT PRIMARY KEY,
  from_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  euros INTEGER,
  thing TEXT,
  ends_on TEXT NOT NULL,
  state TEXT NOT NULL,
  why TEXT,
  winner_id TEXT,
  claimed_by TEXT,
  until INTEGER,
  nudges INTEGER NOT NULL DEFAULT 0,
  seen_from INTEGER NOT NULL DEFAULT 1,
  seen_to INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
) STRICT;
CREATE INDEX bets_from ON bets(from_id);
CREATE INDEX bets_to ON bets(to_id);
CREATE INDEX bets_until ON bets(state, until);

CREATE TABLE votes (
  bet_id TEXT NOT NULL REFERENCES bets(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  for_id TEXT NOT NULL,
  PRIMARY KEY (bet_id, user_id)
) STRICT;

-- from_id doit quelque chose à to_id
CREATE TABLE debts (
  id TEXT PRIMARY KEY,
  from_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  euros INTEGER,
  thing TEXT,
  state TEXT NOT NULL,
  bet_id TEXT UNIQUE REFERENCES bets(id) ON DELETE SET NULL,
  created_at INTEGER NOT NULL
) STRICT;
CREATE INDEX debts_from ON debts(from_id);
CREATE INDEX debts_to ON debts(to_id);

-- Un appareil qui accepte les notifications
CREATE TABLE devices (
  endpoint TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  created_at INTEGER NOT NULL
) STRICT;
CREATE INDEX devices_user ON devices(user_id);

-- La clé qui signe les notifications, créée toute seule à la première demande
CREATE TABLE push_key (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  public TEXT NOT NULL,
  private TEXT NOT NULL,
  site TEXT NOT NULL
) STRICT;

-- Le rappel du versement : un jour du mois, et le dernier mois où c'était fait. Jamais combien.
ALTER TABLE users ADD COLUMN saving_day INTEGER;
ALTER TABLE users ADD COLUMN paid_month TEXT;
ALTER TABLE users ADD COLUMN reminded_month TEXT;
