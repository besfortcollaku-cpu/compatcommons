# CompatCommons local preview

**[Try the live demo](https://besfortcollaku-cpu.github.io/compatcommons/)**

All demo records are fictional and must not be used to choose real replacement parts.

Try `V-0001` in vacuum mode and `DEMO-BAG-C` in bag mode.

A draft compatibility data standard, validator and fictional vacuum-bag lookup demo. All included product and evidence records are fictional. Missing records mean unknown.

## Setup

Install Node.js 26.13.1 and npm, then run from this directory

```sh
npm ci
npm test
npm run schema:check
npm run validate
npm run validate:demo
```

## Command-line lookup

```sh
npm run lookup -- V-0001
npm run lookup -- UNKNOWN-001
```

Identifiers are exact and case-sensitive. Findings retain their recorded scope and conditions.

## Local browser demo

```sh
npm run demo
```

Open http://127.0.0.1:4173/ in your browser. Select vacuum model or replacement bag. Try V-0001, DEMO-BAG-001, DEMO-BAG-B or DEMO-BAG-C. Try UNKNOWN-001 for an unknown result. Stop the server with Ctrl+C.

The server binds to localhost and serves only the demo assets and fictional lookup fixture. This preview has no production dataset or publishing workflow.

## Contributing

See the [contributor guide](CONTRIBUTING.md) to run checks, report problems and submit changes.

## License

The original code, schema, README and fictional fixtures are licensed under MIT. Third-party dependencies retain their respective licenses and notices. See LICENSE for the MIT terms.