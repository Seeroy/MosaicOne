# ADR-0080: Sandboxing untrusted code

Date: 2026-12-06. Status: proposed. Builds on [ADR-0074](0074-multi-user-accounts-and-isolation.md); options only,
nothing is built.

## Context

Skill scripts (`.ts`, `.sh`, `.py` via uv), local MCP servers, isolated module hosts and agent builds run as the
API/worker OS user. Despite a clean environment they can read `/proc` secrets, modify `data` and connect to
internal services, including passwordless Redis. Non-admin code execution requires a stronger isolation boundary.

## Options

| Option | Protects | Does not | Price on self-hosted Docker |
|---|---|---|---|
| **Disabled** for everybody but the administrator | Everything, by not running | Gives users no scripts | None; it is the present state |
| Separate OS user in the same container | Secrets in `/proc`, files of the hub | The compose network, the kernel, limits of memory and processes; users share the other user | Switching users needs root or a setuid helper in the container that holds the secrets |
| bubblewrap or nsjail in `api` and `worker` | Files, processes, network per run | The kernel | Needs user namespaces, which default seccomp and AppArmor of Docker and of some hosts refuse; loosening them weakens the container with the secrets |
| **Separate runner container** without secrets | Secrets, volumes, database, queue, S3; limits by cgroup | The kernel; runs inside it need separating from each other | One more service and a small protocol |
| The runner under gVisor (`runsc`) | Most of the kernel surface as well | Mistakes of configuration | Installed on a Linux host by hand, not in Docker Desktop, some programs run slower or not at all |
| Container per run started by the hub | Strong separation of runs | Needs the Docker socket, which is root on the host | Rejected for that reason |
| MicroVM (Firecracker, Kata) | The strongest | | Needs KVM, absent on many virtual servers; too much for this hub |

## Recommendation

1. **Off by default.** No account but the administrator causes code to run, and a hub without the runner keeps working.
2. **If users get scripts, an optional compose profile `sandbox`** with a runner: its own image, no secrets and no `data`
   volume, a network of its own without Postgres, Redis and S3, read-only root, `cap_drop: ALL` except what its
   supervisor needs to switch users, `no-new-privileges`, limits of memory, CPU, processes and time, a fresh user id and
   an empty directory for every run, files passed in and out by the hub. The hub talks to it over a socket on a volume
   shared for that alone. No network for a run unless the administrator turns on a filtering proxy that refuses private
   addresses.
3. **gVisor as an option** the documentation describes (`runtime: runsc` on the runner), not a requirement.
4. **Scope.** Users first get one-off skill scripts only. Local MCP servers, installing packages, trust and modules
   written by the agent stay with the administrator. Where the runner is absent the right cannot be given and the screen
   says why.
5. **Independent of users, worth doing in M6:** hosts of isolated modules and local MCP servers move away from the
   secrets of the hub (the same runner with a network that reaches only Postgres for hosts, or at least another OS user),
   and Redis gets a password. Until then "isolated" is not a security boundary and the texts keep saying so.

## Consequences

- The default deployment stays as it is. The sandbox is a separate piece of work with its own tests: from inside a run no
  environment of the hub, no file of the hub, no connection to Postgres, Redis or S3, no trace of another run.
- A shared kernel remains without gVisor: acceptable for acquaintances invited by hand, not for strangers.
