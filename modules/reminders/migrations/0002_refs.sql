-- a reminder about a thing of another module: all three or none
ALTER TABLE reminder ADD COLUMN ref_module text, ADD COLUMN ref_entity text, ADD COLUMN ref_id text;
ALTER TABLE reminder ADD CONSTRAINT reminder_ref_whole CHECK (num_nonnulls(ref_module, ref_entity, ref_id) IN (0, 3));
-- the owner said it is dealt with; a repeating reminder is never done, it moves on
ALTER TABLE reminder ADD COLUMN done_at timestamptz(3);
-- one extra fire of a repeating reminder that was put off, so that the series keeps its times
ALTER TABLE reminder ADD COLUMN snoozed_until text CHECK (snoozed_until ~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$');

CREATE INDEX reminder_ref_idx ON reminder (user_id, ref_module, ref_entity, ref_id) WHERE ref_module IS NOT NULL;
