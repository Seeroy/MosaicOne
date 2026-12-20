import { z } from "zod";
import { execIn, type Service } from "./docker.ts";
import { POSTGRES_PASSWORD, POSTGRES_USER, postgresPort } from "./services.ts";

// durability is worth nothing for databases that live as long as a test
const SETTINGS = [
  "listen_addresses=*",
  "fsync=off",
  "synchronous_commit=off",
  "full_page_writes=off",
  "wal_level=minimal",
  "max_wal_senders=0",
  "min_wal_size=32MB",
  "max_wal_size=64MB",
  "shared_buffers=48MB",
  "max_connections=200",
];

// the lock is not inherited by the server, so a second caller only waits for the first one to finish
const START = `
set -e
dir=/var/lib/postgresql/slot-$1
exec 9>/tmp/slot-$1.lock
flock 9
if gosu postgres pg_isready -q -h /var/run/postgresql -p $1; then exit 0; fi
if [ ! -f $dir/ready ]; then
  rm -rf $dir
  echo '${POSTGRES_PASSWORD}' > /tmp/password-$1 && chmod 644 /tmp/password-$1
  gosu postgres initdb -D $dir -U ${POSTGRES_USER} -E UTF8 --locale=en_US.utf8 --no-sync \\
    --auth-local=trust --auth-host=scram-sha-256 --pwfile=/tmp/password-$1 > /dev/null
  echo 'host all all all scram-sha-256' >> $dir/pg_hba.conf
  touch $dir/ready
fi
gosu postgres pg_ctl -D $dir -l /tmp/slot-$1.log -w -s \\
  -o "-p $1 ${SETTINGS.map((setting) => `-c '${setting}'`).join(" ")}" start 9>&-
`;

export interface Cluster {
  /** the connection string of a database of the cluster, as its superuser */
  url(database: string): string;
}

export async function startCluster(service: Service, slot: number): Promise<Cluster> {
  const inside = postgresPort(slot);
  const port = service.port(inside);
  const cluster: Cluster = {
    url: (database) =>
      `postgres://${POSTGRES_USER}:${POSTGRES_PASSWORD}@127.0.0.1:${port}/${database}`,
  };
  // asked inside the container: a client of a forwarded port with nobody behind it waits half a minute
  await execIn(service.name, ["bash", "-c", START, "start", `${inside}`]);
  return cluster;
}

export async function withSql<T>(url: string, work: (sql: Bun.SQL) => Promise<T>): Promise<T> {
  const sql = new Bun.SQL(url, { max: 1 });
  try {
    return await work(sql);
  } finally {
    await sql.close();
  }
}

const Names = z.array(z.object({ name: z.string() }));
// generated here or by the hub, anything else is not ours to drop
const SAFE_NAME = /^[a-z0-9_]+$/;

export const quoted = (name: string): string => {
  if (!SAFE_NAME.test(name)) throw new Error(`unexpected database name ${name}`);
  return `"${name}"`;
};

export const randomName = (prefix: string): string =>
  `${prefix}_${crypto.randomUUID().replaceAll("-", "").slice(0, 16)}`;

export const databaseExists = async (sql: Bun.SQL, name: string): Promise<boolean> => {
  const rows = Names.parse(
    await sql.unsafe("SELECT datname AS name FROM pg_database WHERE datname = $1", [name]),
  );
  return rows.length > 0;
};

export const databaseNames = async (sql: Bun.SQL, pattern: string): Promise<string[]> =>
  Names.parse(
    await sql.unsafe("SELECT datname AS name FROM pg_database WHERE datname ~ $1", [pattern]),
  ).map((row) => row.name);

export const roleNames = async (sql: Bun.SQL, pattern: string): Promise<string[]> =>
  Names.parse(
    await sql.unsafe("SELECT rolname AS name FROM pg_roles WHERE rolname ~ $1", [pattern]),
  ).map((row) => row.name);

export const dropDatabase = async (sql: Bun.SQL, name: string): Promise<void> => {
  await sql.unsafe(`DROP DATABASE IF EXISTS ${quoted(name)} WITH (FORCE)`);
};

/** For a database whose users have just closed: forcing it would fail a client still saying goodbye */
export const dropClosedDatabase = async (sql: Bun.SQL, name: string): Promise<void> => {
  // a plain drop waits a few seconds for the sessions to go, only one that stays is cut off
  await sql.unsafe(`DROP DATABASE IF EXISTS ${quoted(name)}`).catch(() => dropDatabase(sql, name));
};
