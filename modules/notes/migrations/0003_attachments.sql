-- the files a note came with: each lives in the owner's artifact library, the note only remembers which
CREATE TABLE note_attachment (
  note_id uuid NOT NULL REFERENCES note (id) ON DELETE CASCADE,
  artifact_id uuid NOT NULL,
  name text NOT NULL,
  position integer NOT NULL,
  PRIMARY KEY (note_id, artifact_id)
);

-- files of an upload waiting for the owner's yes, then for their turn into the library
CREATE TABLE import_file (
  import_id uuid NOT NULL REFERENCES import_job (id) ON DELETE CASCADE,
  key text NOT NULL,
  position integer NOT NULL,
  name text NOT NULL,
  data bytea NOT NULL,
  -- set when the note of this key was added; a file without it is not wanted
  note_id uuid,
  PRIMARY KEY (import_id, key, position)
);

-- lost: named by the export but not in the file, too big or a program. attached and unsaved: what applying did
ALTER TABLE import_job ADD COLUMN lost integer NOT NULL DEFAULT 0;
ALTER TABLE import_job ADD COLUMN attached integer NOT NULL DEFAULT 0;
ALTER TABLE import_job ADD COLUMN unsaved integer NOT NULL DEFAULT 0;
