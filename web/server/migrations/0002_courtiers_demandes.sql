-- Les courtiers que l'appli ne lit pas encore. Un nom et un compte de demandes, jamais qui l'a demandé.
CREATE TABLE broker_requests (
  name_key TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  count INTEGER NOT NULL,
  asked_at INTEGER NOT NULL
) STRICT;
