CREATE TABLE reminder (
  id uuid PRIMARY KEY DEFAULT uuidv7(),
  user_id uuid NOT NULL,
  text text NOT NULL,
  -- the wall-clock time the owner asked for, in `time_zone`; the scheduler of the core keeps the instant
  at text NOT NULL CHECK (at ~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$'),
  time_zone text NOT NULL,
  -- a subset of RRULE, e.g. FREQ=WEEKLY;BYDAY=MO,TH
  rrule text,
  -- one step back for "Undo" of a snooze
  previous_at text,
  created_at timestamptz(3) NOT NULL DEFAULT now()
);

CREATE INDEX reminder_user_id_idx ON reminder (user_id, created_at DESC);
