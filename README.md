# ediFabric EDI Validate

A GitHub Action that validates X12 and HIPAA EDI files, up to HIPAA SNIP level 4, and shows each error on its line of the file: in pull requests, in the job summary and, if you like, as code scanning alerts.

It runs [`edifabric validate`](https://github.com/EdiFabric/edifabric-mcp#command-line) with ediFabric Native on the runner, so your files stay on it. It works on Linux, Windows and macOS runners.

```yaml
name: EDI

on: [push, pull_request]

jobs:
  validate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: EdiFabric/edi-validate-action@v1
        with:
          files: edi/
          snip: 4
          serial: ${{ secrets.EDIFABRIC_SERIAL }}
```

Each error shows on the line its segment starts on, and the job summary lists every error:

```
1 error in 1 file.

| File                    | Line | Error                                   |
| edi/claims/claim-17.837 | 9    | Invalid EDI code (PRV*BI*PX*203BF0100Y) |
```

## Serial

Keep your ediFabric serial in a repository secret, such as `EDIFABRIC_SERIAL`, and pass it as `serial`. Your serial is under [Your account](https://www.edifabric.com/docs/getting-started/your-account.html). Without a serial, the action uses the free demo serial, which has a small daily quota and isn't for production. Pull requests from forks get no secrets, so they use the demo serial too.

Each file validated counts as one operation on your plan. How the license is checked depends on the plan:

- **Community:** each operation is checked online.
- **Developer:** the runner gets a token for the machine. GitHub's runners are new on every run, and each new machine takes one of the plan's machines for the day, so set `cache-token: true` to keep the token between runs.
- **Enterprise, Perpetual:** pass an offline token as `token`, from a secret. It makes no license calls.

## Inputs

| Input | Default | What it does |
|---|---|---|
| `files` | (required) | Files, folders or patterns such as `inbound/*.837`, separated by spaces or new lines. Folders include their files that don't start with a dot |
| `recursive` | `true` | Whether folders include their subfolders |
| `snip` | | The HIPAA SNIP level to validate up to, 1 to 4 |
| `max-errors` | | The most errors to report for each file |
| `serial` | | Your ediFabric serial, from a secret |
| `token` | | A token issued for you, from a secret |
| `cache-token` | `false` | Keep the license token between runs, for the Developer plan |
| `map` | | A `map.json` with local or custom models. See [Models](https://github.com/EdiFabric/edifabric-mcp#models) |
| `offline` | `false` | Use only the models in `map` |
| `sarif-file` | `edifabric.sarif` | Where to write the SARIF report |
| `upload-sarif` | `false` | Upload the report to GitHub code scanning |
| `fail-on-error` | `true` | Fail the step when a file has errors. License, model and file problems always fail it |
| `version` | `latest` | The version of [`@edifabric/mcp`](https://www.npmjs.com/package/@edifabric/mcp), which has the `edifabric` command |
| `node-version` | `22` | The Node.js version, 18 or later |

## Outputs

| Output | What it is |
|---|---|
| `valid` | `true` when every file is valid |
| `error-count` | The number of errors |
| `exit-code` | The exit code of `edifabric validate`: 0 valid, 1 errors, 2 wrong input, 3 license, 4 no model, 5 file, 6 other |
| `sarif-file` | The SARIF report |

## Code scanning

With `upload-sarif: true`, the errors also become code scanning alerts, which stay until a commit fixes them. The job needs these permissions, and private repositories need GitHub Code Security:

```yaml
    permissions:
      contents: read
      security-events: write
      actions: read
```

## Keep the report

To keep the report, such as for a trading partner or an audit, upload it as an artifact. `if: always()` keeps it when the files have errors:

```yaml
      - uses: EdiFabric/edi-validate-action@v1
        id: edi
        with:
          files: edi/
          serial: ${{ secrets.EDIFABRIC_SERIAL }}
      - uses: actions/upload-artifact@v7
        if: always()
        with:
          name: edi-validation
          path: ${{ steps.edi.outputs.sarif-file }}
```

## Other CI systems

The action runs one command, which works in any pipeline with Node.js 18 or later. `--report junit` writes a test report for CI dashboards:

```bash
npx -y edifabric validate edi/ --recursive --snip 4 --report junit -o edi-validation.xml
```

This action is open source under the MIT license. ediFabric Native, which `edifabric` uses through the [`edifabric-x12`](https://www.npmjs.com/package/edifabric-x12) package, is licensed under the [ediFabric EULA](https://www.edifabric.com/files/eula.pdf).
