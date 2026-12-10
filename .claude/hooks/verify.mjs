import { existsSync } from 'node:fs';
import { join } from 'node:path';
import {
    clearState,
    has,
    hasNodePackage,
    isFrontend,
    isPhp,
    loadState,
    nodeBin,
    phpBin,
    projectDir,
    readInput,
    run,
    saveState,
} from './lib.mjs';

const MAX_ATTEMPTS = 3;
const MAX_LINES = 40;

const input = await readInput();
const state = loadState(input.session_id);
const files = state.files.filter((file) => existsSync(join(projectDir, file)));

if (files.length === 0) {
    clearState(input.session_id);
    process.exit(0);
}

state.attempts = input.stop_hook_active ? state.attempts + 1 : 1;

if (state.attempts > MAX_ATTEMPTS) {
    clearState(input.session_id);
    process.stderr.write(
        `Verification still failing after ${MAX_ATTEMPTS} attempts, giving up.\n`,
    );
    process.exit(0);
}

saveState(input.session_id, state);

const phpFiles = files.filter(isPhp);
const phpSourceFiles = phpFiles.filter((file) => !file.startsWith('tests/'));
const frontendFiles = files.filter(isFrontend);
const failures = [];

function check(name, result) {
    if (result.ok) {
        return;
    }

    const lines = result.output.split('\n');
    const trimmed =
        lines.length > MAX_LINES
            ? [
                  ...lines.slice(0, MAX_LINES),
                  `... ${lines.length - MAX_LINES} more lines`,
              ]
            : lines;

    failures.push(`## ${name}\n${trimmed.join('\n')}`);
}

if (phpSourceFiles.length > 0 && has('vendor/bin/phpstan')) {
    check(
        'PHPStan',
        run(phpBin('phpstan'), [
            'analyse',
            '--no-progress',
            '--error-format=raw',
            '--memory-limit=2G',
            ...phpSourceFiles,
        ]),
    );
}

if (phpFiles.length > 0 && has('vendor/bin/pest')) {
    check('Pest (dirty)', run(phpBin('pest'), ['--compact', '--dirty']));
}

if (frontendFiles.length > 0) {
    if (hasNodePackage('vite-plus')) {
        check(
            'vp check',
            run(nodeBin('vp'), [
                'check',
                '--quiet',
                '--no-error-on-unmatched-pattern',
                ...frontendFiles,
            ]),
        );
    }

    if (
        hasNodePackage('vue-tsc') &&
        frontendFiles.some((file) => /\.(vue|ts|tsx)$/.test(file))
    ) {
        check('vue-tsc', run(nodeBin('vue-tsc'), ['--noEmit']));
    }
}

if (failures.length > 0) {
    process.stderr.write(
        `Checks failed for files edited in this session. Fix the errors below.\n\n${failures.join('\n\n')}\n`,
    );
    process.exit(2);
}

clearState(input.session_id);
process.exit(0);
