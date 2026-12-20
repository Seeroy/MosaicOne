CREATE TABLE task_list (
  id uuid PRIMARY KEY DEFAULT uuidv7(),
  user_id uuid NOT NULL,
  name text NOT NULL,
  created_at timestamptz(3) NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX task_list_user_id_name_key ON task_list (user_id, lower(name));

CREATE TABLE task (
  id uuid PRIMARY KEY DEFAULT uuidv7(),
  user_id uuid NOT NULL,
  list_id uuid REFERENCES task_list (id) ON DELETE SET NULL,
  title text NOT NULL,
  notes text NOT NULL DEFAULT '',
  -- a calendar day as text 'YYYY-MM-DD': a due day has no time zone, and ISO strings sort as dates
  due_on text CHECK (due_on ~ '^\d{4}-\d{2}-\d{2}$'),
  -- 0 none, 1 low, 2 medium, 3 high
  priority smallint NOT NULL DEFAULT 0 CHECK (priority BETWEEN 0 AND 3),
  estimate_minutes integer CHECK (estimate_minutes BETWEEN 1 AND 1440),
  done_at timestamptz(3),
  created_at timestamptz(3) NOT NULL DEFAULT now(),
  updated_at timestamptz(3) NOT NULL DEFAULT now()
);

CREATE INDEX task_user_id_open_idx ON task (user_id, done_at, due_on);
CREATE INDEX task_list_id_idx ON task (list_id);

-- what a reversible change replaced, so "Undo" restores the old value and not a guess
CREATE TABLE task_change (
  id uuid PRIMARY KEY DEFAULT uuidv7(),
  user_id uuid NOT NULL,
  task_id uuid NOT NULL REFERENCES task (id) ON DELETE CASCADE,
  field text NOT NULL,
  old_value text,
  created_at timestamptz(3) NOT NULL DEFAULT now()
);

CREATE INDEX task_change_task_id_idx ON task_change (task_id, field, created_at DESC);
