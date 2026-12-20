-- an accepted block of the day plan is the planned time of the task itself
ALTER TABLE task ADD COLUMN planned_start timestamptz(3);
ALTER TABLE task ADD COLUMN planned_minutes integer CHECK (planned_minutes BETWEEN 5 AND 1440);

ALTER TABLE task ADD CONSTRAINT task_plan_whole CHECK ((planned_start IS NULL) = (planned_minutes IS NULL));

CREATE INDEX task_user_id_planned_idx ON task (user_id, planned_start) WHERE planned_start IS NOT NULL;
