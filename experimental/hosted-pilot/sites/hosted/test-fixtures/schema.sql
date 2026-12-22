CREATE TABLE hosted_oauth_tx (
  browser_hash TEXT PRIMARY KEY,
  state TEXT NOT NULL,
  verifier TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX hosted_oauth_tx_expiry ON hosted_oauth_tx(expires_at);

CREATE TABLE hosted_owner_session (
  session_hash TEXT PRIMARY KEY,
  principal TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX hosted_owner_session_expiry ON hosted_owner_session(expires_at);
