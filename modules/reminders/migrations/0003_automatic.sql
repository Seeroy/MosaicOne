-- a module made it by itself, such as the end of an insurance, and not the owner
ALTER TABLE reminder ADD COLUMN automatic boolean NOT NULL DEFAULT false;
-- those about things of other modules were mirrored by them; the ones of a task are set by hand
UPDATE reminder SET automatic = true
  WHERE ref_module IS NOT NULL AND ref_module NOT IN ('mosaic.tasks', 'mosaic.reminders');
