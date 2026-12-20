import { afterEach, describe, expect, test } from "bun:test";
import { onlineManager, QueryClient, QueryObserver } from "@tanstack/react-query";
import { watchSessionEnd } from "../api/session-end.ts";
import { createConnection } from "./connection.ts";

const stops: Array<() => void> = [];

afterEach(() => {
  for (const stop of stops.splice(0)) stop();
});

const until = async (done: () => boolean): Promise<void> => {
  for (let step = 0; step < 400 && !done(); step += 1) await Bun.sleep(5);
  expect(done()).toBe(true);
};

/** A switchable hub, a query and the connection between them */
function setup() {
  const hub = { up: true, figure: 1 };
  const client = new QueryClient({ defaultOptions: { queries: { retry: 3, retryDelay: 20 } } });
  client.mount();
  const connection = createConnection(client, () => Promise.resolve(hub.up), 20);
  const observer = new QueryObserver(client, {
    queryKey: ["figure"],
    queryFn: () =>
      hub.up ? Promise.resolve(hub.figure) : Promise.reject(new TypeError("Failed to fetch")),
  });
  stops.push(
    connection.start(new EventTarget(), true),
    observer.subscribe(() => undefined),
    () => {
      client.unmount();
      client.clear();
    },
  );
  return { hub, client, connection, observer };
}

describe("connection", () => {
  test("without the hub the last figure stays and no error shows; the hub back, it is asked anew", async () => {
    const { hub, connection, observer } = setup();
    await until(() => observer.getCurrentResult().data === 1);

    hub.up = false;
    void observer.refetch();
    await until(() => !onlineManager.isOnline());
    await Bun.sleep(100);
    expect(observer.getCurrentResult()).toMatchObject({ data: 1, error: null });

    hub.figure = 2;
    hub.up = true;
    await until(() => observer.getCurrentResult().data === 2);
    await until(() => !connection.isCatchingUp());
    expect(onlineManager.isOnline()).toBe(true);
  });

  test("a refusal of the api itself leaves the connection alone", async () => {
    const { client } = setup();
    await client
      .fetchQuery({
        queryKey: ["refused"],
        queryFn: () => Promise.reject({ code: "NOT_FOUND" }),
        retry: false,
      })
      .catch(() => undefined);
    await Bun.sleep(50);
    expect(onlineManager.isOnline()).toBe(true);
  });
});

describe("watchSessionEnd", () => {
  test("speaks only when data already received is refused for lack of a session", async () => {
    const client = new QueryClient();
    let ended = 0;
    stops.push(
      watchSessionEnd(client, () => (ended += 1)),
      () => client.clear(),
    );
    const read = (key: string, fail: boolean): Promise<unknown> =>
      client
        .fetchQuery({
          queryKey: [key],
          queryFn: () => (fail ? Promise.reject({ code: "UNAUTHENTICATED" }) : Promise.resolve(1)),
          staleTime: 0,
        })
        .catch(() => undefined);

    await read("never", true);
    expect(ended).toBe(0);
    await read("seen", false);
    await read("seen", true);
    expect(ended).toBe(1);
  });
});
