PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS players(
 id INTEGER PRIMARY KEY, username TEXT NOT NULL COLLATE NOCASE UNIQUE,
 salt BLOB NOT NULL, password_hash BLOB NOT NULL, created_at INTEGER NOT NULL,
 balance INTEGER NOT NULL DEFAULT 0 CHECK(balance>=0 AND balance<=1000000000),
 balance_version INTEGER NOT NULL DEFAULT 0, x INTEGER NOT NULL DEFAULT 4 CHECK(x BETWEEN 0 AND 8),
 y INTEGER NOT NULL DEFAULT 6 CHECK(y BETWEEN 0 AND 8), last_move INTEGER NOT NULL DEFAULT 0,
 last_chat INTEGER NOT NULL DEFAULT 0, style INTEGER NOT NULL DEFAULT 0 CHECK(style BETWEEN 0 AND 5),
 share_inventory INTEGER NOT NULL DEFAULT 0 CHECK(share_inventory IN(0,1)), showcase TEXT
);
CREATE TABLE IF NOT EXISTS sessions(
 hash TEXT PRIMARY KEY, player_id INTEGER NOT NULL UNIQUE REFERENCES players(id) ON DELETE CASCADE,
 expires_at INTEGER NOT NULL, last_seen INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS issued(def TEXT PRIMARY KEY, count INTEGER NOT NULL CHECK(count>=0));
CREATE TABLE IF NOT EXISTS items(
 id TEXT PRIMARY KEY, def TEXT NOT NULL, serial INTEGER NOT NULL CHECK(serial>0),
 owner INTEGER NOT NULL REFERENCES players(id), version INTEGER NOT NULL DEFAULT 0,
 created_at INTEGER NOT NULL, UNIQUE(def,serial)
);
CREATE INDEX IF NOT EXISTS items_owner ON items(owner);
CREATE TABLE IF NOT EXISTS item_history(
 id INTEGER PRIMARY KEY, item_id TEXT NOT NULL REFERENCES items(id),
 from_owner INTEGER REFERENCES players(id), to_owner INTEGER NOT NULL REFERENCES players(id),
 event TEXT NOT NULL, trade_id TEXT, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS ledger(
 id INTEGER PRIMARY KEY, player_id INTEGER NOT NULL REFERENCES players(id),
 delta INTEGER NOT NULL, balance_after INTEGER NOT NULL CHECK(balance_after>=0),
 event TEXT NOT NULL, reference TEXT NOT NULL, created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS ledger_player ON ledger(player_id,id);
CREATE TABLE IF NOT EXISTS daily_claims(
 player_id INTEGER NOT NULL REFERENCES players(id), day TEXT NOT NULL,
 PRIMARY KEY(player_id,day)
);
CREATE TABLE IF NOT EXISTS purchase_receipts(
 player_id INTEGER NOT NULL REFERENCES players(id), request_id TEXT NOT NULL,
 def TEXT NOT NULL, item_id TEXT NOT NULL REFERENCES items(id),
 PRIMARY KEY(player_id,request_id)
);
CREATE TABLE IF NOT EXISTS trades(
 id TEXT PRIMARY KEY, proposer INTEGER NOT NULL REFERENCES players(id),
 recipient INTEGER NOT NULL REFERENCES players(id), give_item TEXT REFERENCES items(id),
 take_item TEXT REFERENCES items(id), give_credits INTEGER NOT NULL CHECK(give_credits>=0),
 take_credits INTEGER NOT NULL CHECK(take_credits>=0), give_version INTEGER, take_version INTEGER,
 proposer_balance_version INTEGER NOT NULL, recipient_balance_version INTEGER NOT NULL,
 digest TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN('offered','reviewed','completed','cancelled')),
 created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, reviewed_at INTEGER, completed_at INTEGER,
 CHECK(proposer<>recipient)
);
CREATE INDEX IF NOT EXISTS trade_proposer ON trades(proposer,created_at);
CREATE INDEX IF NOT EXISTS trade_recipient ON trades(recipient,created_at);
CREATE TABLE IF NOT EXISTS messages(
 id INTEGER PRIMARY KEY, player_id INTEGER NOT NULL REFERENCES players(id),
 message TEXT NOT NULL CHECK(length(message) BETWEEN 1 AND 180), created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS blocks(
 blocker INTEGER NOT NULL REFERENCES players(id), blocked INTEGER NOT NULL REFERENCES players(id),
 PRIMARY KEY(blocker,blocked), CHECK(blocker<>blocked)
);
CREATE TABLE IF NOT EXISTS reports(
 id INTEGER PRIMARY KEY, reporter INTEGER NOT NULL REFERENCES players(id),
 message_id INTEGER NOT NULL REFERENCES messages(id), reason TEXT NOT NULL,
 created_at INTEGER NOT NULL, UNIQUE(reporter,message_id)
);
PRAGMA user_version=1;
