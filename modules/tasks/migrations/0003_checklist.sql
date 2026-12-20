CREATE TABLE checklist_item (
  id uuid PRIMARY KEY DEFAULT uuidv7(),
  user_id uuid NOT NULL,
  task_id uuid NOT NULL REFERENCES task (id) ON DELETE CASCADE,
  title text NOT NULL,
  position integer NOT NULL,
  done_at timestamptz(3),
  -- an item turned into a task of its own stays here hidden, so "Undo" brings the same item back
  promoted_at timestamptz(3),
  -- no foreign key: deleting the new task must not put the item back by itself
  promoted_task_id uuid,
  created_at timestamptz(3) NOT NULL DEFAULT now()
);

CREATE INDEX checklist_item_task_id_idx ON checklist_item (task_id, position);
