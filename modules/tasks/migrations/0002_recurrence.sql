-- a repeating task is a chain of ordinary tasks: completing one makes the next
ALTER TABLE task ADD COLUMN rrule text;
-- the day the rule counts from, so "every other week" and COUNT keep their place along the chain
ALTER TABLE task ADD COLUMN series_start text CHECK (series_start ~ '^\d{4}-\d{2}-\d{2}$');
-- the instance this one made when it was completed: reopening takes it back, completing again makes no second one
ALTER TABLE task ADD COLUMN spawned_id uuid REFERENCES task (id) ON DELETE SET NULL;

ALTER TABLE task ADD CONSTRAINT task_repeat_anchor CHECK (rrule IS NULL OR series_start IS NOT NULL);

CREATE INDEX task_spawned_id_idx ON task (spawned_id) WHERE spawned_id IS NOT NULL;
CREATE INDEX task_user_id_done_at_idx ON task (user_id, done_at) WHERE done_at IS NOT NULL;
