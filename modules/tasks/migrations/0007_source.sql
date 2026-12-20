-- a task another module keeps for a record of its own, such as a lab of Study
ALTER TABLE task
  ADD COLUMN source_type text,
  ADD COLUMN source_id text,
  ADD COLUMN source_label text,
  ADD CONSTRAINT task_source_pair CHECK ((source_type IS NULL) = (source_id IS NULL));

-- one task per record, so a repeated or concurrent request never makes a second one
CREATE UNIQUE INDEX task_source_key ON task (user_id, source_type, source_id)
  WHERE source_type IS NOT NULL;
