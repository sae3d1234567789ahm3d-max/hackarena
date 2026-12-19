CREATE TYPE user_role AS ENUM ('admin','coach','judge','team');
CREATE TYPE tournament_status AS ENUM ('draft','registration','frozen','running','finished');
CREATE TYPE submission_verdict AS ENUM ('pending','accepted','wrong_answer','time_limit','runtime_error','compile_error');

CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role user_role NOT NULL DEFAULT 'team',
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE teams (
  id SERIAL PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  owner_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE tournaments (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  coach_id INT REFERENCES users(id),
  status tournament_status NOT NULL DEFAULT 'draft',
  starts_at TIMESTAMPTZ,
  duration_min INT NOT NULL DEFAULT 120,
  freeze_min INT NOT NULL DEFAULT 15,
  penalty_min INT NOT NULL DEFAULT 20
);

CREATE TABLE tournament_teams (
  tournament_id INT REFERENCES tournaments(id) ON DELETE CASCADE,
  team_id INT REFERENCES teams(id) ON DELETE CASCADE,
  approved BOOLEAN NOT NULL DEFAULT false,
  PRIMARY KEY (tournament_id, team_id)
);

CREATE TABLE problems (
  id SERIAL PRIMARY KEY,
  tournament_id INT NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  title TEXT NOT NULL,
  statement TEXT NOT NULL,
  time_limit_ms INT NOT NULL DEFAULT 1000,
  memory_limit_mb INT NOT NULL DEFAULT 256,
  tests JSONB NOT NULL DEFAULT '[]',
  reference_solution TEXT,
  UNIQUE (tournament_id, code)
);

CREATE TABLE submissions (
  id SERIAL PRIMARY KEY,
  tournament_id INT NOT NULL REFERENCES tournaments(id),
  problem_id INT NOT NULL REFERENCES problems(id),
  team_id INT NOT NULL REFERENCES teams(id),
  language TEXT NOT NULL,
  code TEXT NOT NULL,
  verdict submission_verdict NOT NULL DEFAULT 'pending',
  detail TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE audit_logs (
  id BIGSERIAL PRIMARY KEY,
  actor_id INT REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  details JSONB,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_sub_tour_team ON submissions (tournament_id, team_id, problem_id);
CREATE INDEX idx_sub_pending ON submissions (team_id) WHERE verdict = 'pending';
CREATE INDEX idx_audit_action ON audit_logs (action text_pattern_ops);