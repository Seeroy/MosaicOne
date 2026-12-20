-- only what the owner said about the goals of a day is stored; the automatic ones are picked on every read
CREATE TABLE day_goal (
  user_id uuid NOT NULL,
  -- a calendar day as text, like task.due_on
  day text NOT NULL CHECK (day ~ '^\d{4}-\d{2}-\d{2}$'),
  task_id uuid NOT NULL REFERENCES task (id) ON DELETE CASCADE,
  state text NOT NULL CHECK (state IN ('pinned', 'removed')),
  created_at timestamptz(3) NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, day, task_id)
);
