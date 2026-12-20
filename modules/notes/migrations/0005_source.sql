-- a note written for a record of another module, such as a lab or a class of Study
ALTER TABLE note
  ADD COLUMN source_type text,
  ADD COLUMN source_id text,
  -- the name of that module as the button back to the record says it
  ADD COLUMN source_label text,
  -- the title it was asked for with, which a rename does not change
  ADD COLUMN source_key text,
  ADD CONSTRAINT note_source_whole CHECK (
    num_nulls(source_type, source_id, source_label, source_key) IN (0, 4)
  );

-- asking twice for the same note of a record never writes a second one
CREATE UNIQUE INDEX note_source_unique ON note (user_id, source_type, source_id, source_key)
  WHERE source_type IS NOT NULL;
