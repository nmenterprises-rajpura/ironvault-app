-- IronVault schema. Same SQL runs on local SQLite and Cloudflare D1.
CREATE TABLE IF NOT EXISTS users(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('nm_admin','gym_owner')),
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS gyms(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  owner_user_id INTEGER NOT NULL REFERENCES users(id),
  gym_code TEXT UNIQUE NOT NULL,
  qr_token TEXT NOT NULL,
  name TEXT NOT NULL, owner_name TEXT DEFAULT '', city TEXT DEFAULT '', timing TEXT DEFAULT '',
  plan TEXT NOT NULL DEFAULT 'free', plan_locked_until TEXT,
  status TEXT NOT NULL DEFAULT 'active', frozen_until TEXT,
  currency TEXT DEFAULT 'INR', pin_hash TEXT,
  theme_json TEXT DEFAULT '{}', widgets_json TEXT DEFAULT '[]',
  consent_at TEXT, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS members(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  gym_id INTEGER NOT NULL REFERENCES gyms(id),
  member_number INTEGER NOT NULL,
  name TEXT NOT NULL, phone TEXT DEFAULT '', goal TEXT DEFAULT '',
  fee REAL DEFAULT 0, expiry_date TEXT NOT NULL, frozen_until TEXT,
  created_at TEXT NOT NULL,
  UNIQUE(gym_id, member_number)
);
CREATE TABLE IF NOT EXISTS attendance(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  gym_id INTEGER NOT NULL, member_id INTEGER NOT NULL,
  date TEXT NOT NULL, created_at TEXT NOT NULL,
  UNIQUE(member_id, date)
);
CREATE TABLE IF NOT EXISTS sessions(
  token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL,
  gym_id INTEGER, expires_at TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS tickets(
  id INTEGER PRIMARY KEY AUTOINCREMENT, gym_id INTEGER NOT NULL,
  message TEXT NOT NULL, reply TEXT DEFAULT '', status TEXT DEFAULT 'open',
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS plan_orders(
  id INTEGER PRIMARY KEY AUTOINCREMENT, gym_id INTEGER NOT NULL,
  plan TEXT NOT NULL, amount REAL NOT NULL, utr TEXT NOT NULL,
  razorpay_order_id TEXT, razorpay_payment_id TEXT,
  status TEXT DEFAULT 'pending', created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS plan_proposals(
  id TEXT PRIMARY KEY, gym_id INTEGER NOT NULL, plan TEXT NOT NULL,
  used INTEGER DEFAULT 0, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS otps(
  id INTEGER PRIMARY KEY AUTOINCREMENT, gym_id INTEGER NOT NULL,
  channel TEXT, destination TEXT, code_hash TEXT DEFAULT '',
  expires_at TEXT, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS audit_log(
  id INTEGER PRIMARY KEY AUTOINCREMENT, actor_email TEXT, actor_role TEXT,
  action TEXT, detail TEXT, created_at TEXT NOT NULL
);
