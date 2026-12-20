# Contributing

Thank you for looking into MosaicOne. The first release is being prepared, so please open an issue before a large change:
check the [architecture decisions](docs/adr/) first.

## Getting started

You need [Bun](https://bun.sh) 1.4 and Docker. How to run the hub locally is in the
[README](README.md#development).

- [`AGENTS.md`](AGENTS.md): the stack, the structure and the rules of the code, for people and for coding agents
- [`docs/README.md`](docs/README.md): documentation index
- [`docs/tools.md`](docs/tools.md): built-in agent tools
- [`docs/module-sdk.md`](docs/module-sdk.md): how to write a module; start from [`templates/module`](templates/module)
- [`docs/design/GUIDELINES.md`](docs/design/GUIDELINES.md): anything visual

Documentation, code, comments and commits are in English. Issues are welcome in either language.

## Pull requests

1. One pull request, one change, with a test that fails without it.
2. Only `bun`: one `bun.lock` at the root, no npm, pnpm or yarn.
3. A change of behaviour updates its document in the same pull request; a change of a decision comes with an ADR.
4. A change of the API contract comes with `bun run codegen` and the regenerated client.
5. Sample data is neutral (`alex@acme.test`, "Acme"): no real names, addresses or keys.
6. Commits follow [Conventional Commits](https://www.conventionalcommits.org): `type(scope): description` in lower case,
   with `feat`, `fix`, `ref`, `perf`, `docs`, `chore`, `test` or `security` as the type.

Before you push:

```bash
bun run format:check && bun run lint && bun run knip && bun run typecheck
bun run test:changed
```

Modules that do not ship with the hub live in
[mosaicone-modules](https://github.com/Seeroy/mosaicone-modules). If you keep one in `external/`, git ignores it, but
`bun install` writes it into `bun.lock`. Leave those entries out of the commit.

## Security

Please do not report a vulnerability in a public issue, see [SECURITY.md](SECURITY.md).
