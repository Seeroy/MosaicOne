-- words the owner files a note under; lowercase, without the leading #
ALTER TABLE note ADD COLUMN tags text[] NOT NULL DEFAULT '{}';
CREATE INDEX note_tags_idx ON note USING gin (tags);
