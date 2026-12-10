import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import {
    has,
    hasNodePackage,
    isFrontend,
    isIgnored,
    isPhp,
    loadState,
    nodeBin,
    phpBin,
    projectDir,
    readInput,
    run,
    saveState,
    toRelative,
} from './lib.mjs';

const input = await readInput();
const filePath = input.tool_input?.file_path ?? input.tool_input?.notebook_path;

if (!filePath || !existsSync(resolve(projectDir, filePath))) {
    process.exit(0);
}

const file = toRelative(filePath);

if (isIgnored(file)) {
    process.exit(0);
}

if (isPhp(file) && has('vendor/bin/pint')) {
    run(phpBin('pint'), [file]);
}

if (isFrontend(file)) {
    if (hasNodePackage('vite-plus')) {
        run(nodeBin('vp'), ['fmt', file, '--no-error-on-unmatched-pattern']);
    } else if (hasNodePackage('prettier')) {
        run(nodeBin('prettier'), ['--write', '--ignore-unknown', file]);
    }
}

const state = loadState(input.session_id);

if (!state.files.includes(file)) {
    state.files.push(file);
}

saveState(input.session_id, state);

process.exit(0);
