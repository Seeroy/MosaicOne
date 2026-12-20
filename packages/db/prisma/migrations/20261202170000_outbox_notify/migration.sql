-- wakes the relay the moment an event is committed; the poll is only the fallback
CREATE FUNCTION "outbox_event_notify"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_notify('outbox_event', '');
  RETURN NULL;
END;
$$;

CREATE TRIGGER "outbox_event_notify"
AFTER INSERT ON "outbox_event"
FOR EACH STATEMENT EXECUTE FUNCTION "outbox_event_notify"();
