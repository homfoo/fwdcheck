# fwdcheck

Check that a local TCP forward reaches the remote service and print the
round-trip time.

```sh
node --experimental-strip-types src/cli.ts localhost:5432 --timeout 2
```

Tests: `node --test --experimental-strip-types tests/`.
