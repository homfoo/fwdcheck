# fwdcheck

Check that a local TCP forward actually reaches the remote service, and report
the round-trip time. One target per run, or several; plain lines or one JSON
object.

```sh
node --experimental-strip-types src/cli.ts localhost:5432 --timeout 2 --repeat 3
```

Exit code 0 when every probe connects, 1 when any fails or times out, 2 on bad
arguments. `--json` prints per-target results plus an aggregate summary, and
`--repeat` samples each target several times so the summary average is not a
single reading. Hosts are plain hostnames or dotted IPv4; bracketed IPv6 is not
handled yet.

Run the tests with `node --test --experimental-strip-types tests/`.
