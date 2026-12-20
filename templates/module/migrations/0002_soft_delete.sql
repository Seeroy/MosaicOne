-- a deleted line stays for a while, so it can be brought back
ALTER TABLE item ADD COLUMN deleted_at timestamptz(3);
