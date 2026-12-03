// Reads the SARIF report from edifabric validate and shows it in GitHub: an annotation on the line of each error,
// which pull requests show on the changed files, and a job summary with every error. Sets the error-count output.
import fs from 'node:fs';

const sarifFile = process.env.INPUT_SARIF_FILE || 'edifabric.sarif';
const exitCode = Number(process.env.EDIFABRIC_EXIT_CODE || 6);
const MAX_ROWS = 500;

const EXIT_CODES = {
    2: 'the files or options are wrong, such as a file that doesn\'t exist',
    3: 'a license problem: the serial, token, plan or quota',
    4: 'there\'s no model for a transaction, or the spec wasn\'t found',
    5: 'a file wasn\'t found or is too large',
    6: 'an unexpected error',
};

let results = [];
if (exitCode <= 1 && fs.existsSync(sarifFile)) {
    const log = JSON.parse(fs.readFileSync(sarifFile, 'utf8'));
    results = (log.runs || []).flatMap((run) => run.results || []).map((r) => {
        const location = r.locations?.[0]?.physicalLocation;
        return {
            file: location?.artifactLocation?.uri || '',
            line: location?.region?.startLine || 1,
            message: r.message?.text || r.ruleId || 'EDI error',
        };
    });
}

// Workflow commands: https://docs.github.com/actions/reference/workflow-commands-for-github-actions
const escapeData = (s) => String(s).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
const escapeProperty = (s) => escapeData(s).replace(/:/g, '%3A').replace(/,/g, '%2C');
for (const r of results)
    console.log(`::error file=${escapeProperty(r.file)},line=${r.line},title=EDI validation::${escapeData(r.message)}`);

const files = new Set(results.map((r) => r.file));
const plural = (n, noun) => `${n} ${noun}${n === 1 ? '' : 's'}`;
const cell = (s) => String(s).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');

let summary = '## EDI validation\n\n';
if (exitCode > 1)
    summary += `edifabric validate stopped with exit code ${exitCode}: ${EXIT_CODES[exitCode] || EXIT_CODES[6]}. Its message is in the step's log.\n`;
else if (!results.length)
    summary += 'Every file is valid.\n';
else {
    summary += `${plural(results.length, 'error')} in ${plural(files.size, 'file')}.\n\n| File | Line | Error |\n|---|---|---|\n`;
    summary += results.slice(0, MAX_ROWS).map((r) => `| ${cell(r.file)} | ${r.line} | ${cell(r.message)} |`).join('\n');
    summary += results.length > MAX_ROWS ? `\n\nThe first ${MAX_ROWS} are listed; the SARIF report, ${sarifFile}, has them all.\n` : '\n';
}

if (process.env.GITHUB_STEP_SUMMARY)
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
else
    console.log(summary);
if (process.env.GITHUB_OUTPUT)
    fs.appendFileSync(process.env.GITHUB_OUTPUT, `error-count=${results.length}\n`);
