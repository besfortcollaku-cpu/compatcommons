# Contributing to CompatCommons

Thanks for helping improve the fictional preview. Keep examples clearly fictional and changes small.

## Set up locally

Install Node.js 26.13.1 and npm. From the repository directory, run

```sh
npm ci
npm test
npm run schema:check
npm run validate
npm run validate:demo
```

## Run the demo

```sh
npm run demo
```

Open http://127.0.0.1:4173/ in your browser. Try `V-0001` in vacuum mode or `DEMO-BAG-C` in bag mode. Use Ctrl+C to stop the server. You can also run `npm run lookup -- V-0001` in the terminal.

The live site uses the static files in `docs/`. Changes to the local fixture do not automatically update the live site. Keep deployment changes separate for maintainer review.

## Report a problem

Open a GitHub issue with the steps to reproduce, the fictional identifier used, what you expected, and what happened. Include your Node.js version if relevant. Keep screenshots and logs free of personal information.

Do not put real product observations, photos, serial numbers, or copied manufacturer catalog data in public issues or pull requests. The real-data submission process is not open yet.

## Submit a small change

1. Fork the repository and clone your fork.
2. Create a branch for one change, such as `git switch -c fix-example`.
3. Make the change and run the checks above.
4. Commit the relevant files and push your branch to your fork.
5. Open a pull request describing the change, why it helps, and which checks passed. Include any failures or limitations.

## Beginner task

Add one clearly fictional compatibility example and a test for its result.

1. Start with `fixtures/lookup-demo.fictional.json` as a reference. Use invented identifiers, products, evidence and reviews. Keep references consistent and preserve the original bag-to-vacuum direction, scope and conditions.
2. Add a dedicated fictional test fixture under `test/fixtures/` so existing demo results stay unchanged.
3. Add a `node:test` test under `test/`. Validate the fixture with `validateDataset` from `src/validator.js`, then use `lookupDemo` from `src/demo-lookup.js` to assert the expected finding and any conditions. For a conditional example, assert the specific prerequisite value too.
4. Run `npm test` and include the result in your pull request. Ask for review if the example needs a schema change.

## License

Contributions to the original code, documentation and fictional fixtures are intended for the MIT-licensed project. Do not copy third-party material without the necessary rights.
