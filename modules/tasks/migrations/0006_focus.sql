CREATE TABLE focus_session (
  id uuid PRIMARY KEY DEFAULT uuidv7(),
  user_id uuid NOT NULL,
  task_id uuid REFERENCES task (id) ON DELETE SET NULL,
  -- what the session was about stays readable after the task is gone
  task_title text NOT NULL DEFAULT '',
  planned_minutes integer NOT NULL CHECK (planned_minutes BETWEEN 1 AND 480),
  pomodoro boolean NOT NULL DEFAULT false,
  started_at timestamptz(3) NOT NULL,
  paused_at timestamptz(3),
  -- the finished pauses added up; their times are in `pauses`
  paused_ms integer NOT NULL DEFAULT 0 CHECK (paused_ms >= 0),
  pauses jsonb NOT NULL DEFAULT '[]',
  ended_at timestamptz(3),
  outcome text CHECK (outcome IN ('completed', 'stopped')),
  note text NOT NULL DEFAULT '',
  CHECK ((ended_at IS NULL) = (outcome IS NULL))
);

-- one session runs at a time
CREATE UNIQUE INDEX focus_session_active_key ON focus_session (user_id) WHERE ended_at IS NULL;
CREATE INDEX focus_session_user_id_started_idx ON focus_session (user_id, started_at);
