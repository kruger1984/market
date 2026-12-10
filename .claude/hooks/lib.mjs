import { spawnSync } from 'node:child_process';
import {
    existsSync,
    mkdirSync,
    readFileSync,
    rmSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve, sep } from 'node:path';

export const projectDir = resolve(
    process.env.CLAUDE_PROJECT_DIR ?? process.cwd(),
);

export async function readInput() {
    let raw = '';
    for await (const chunk of process.stdin) {
        raw += chunk;
    }

    try {
        return JSON.parse(raw || '{}');
    } catch {
        return {};
    }
}

export function toRelative(filePath) {
    return relative(projectDir, resolve(projectDir, filePath))
        .split(sep)
        .join('/');
}

export function has(path) {
    return existsSync(join(projectDir, path));
}

export function packageJson() {
    if (!has('package.json')) {
        return {};
    }

    try {
        return JSON.parse(
            readFileSync(join(projectDir, 'package.json'), 'utf8'),
        );
    } catch {
        return {};
    }
}

export function hasNodePackage(name) {
    const pkg = packageJson();

    return Boolean(pkg.dependencies?.[name] ?? pkg.devDependencies?.[name]);
}

export function nodeBin(name) {
    return `"${join(projectDir, 'node_modules', '.bin', name)}"`;
}

export function phpBin(name) {
    return `php "${join(projectDir, 'vendor', 'bin', name)}"`;
}

export function run(command, args = []) {
    const result = spawnSync(
        [command, ...args.map((arg) => `"${arg}"`)].join(' '),
        {
            cwd: projectDir,
            shell: true,
            encoding: 'utf8',
            env: { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1' },
            maxBuffer: 32 * 1024 * 1024,
        },
    );

    return {
        ok: result.status === 0,
        output: `${result.stdout ?? ''}${result.stderr ?? ''}`.trim(),
    };
}

function statePath(sessionId) {
    const dir = join(tmpdir(), 'claude-hooks');
    mkdirSync(dir, { recursive: true });

    return join(
        dir,
        `${String(sessionId ?? 'default').replace(/[^\w-]/g, '')}.json`,
    );
}

export function loadState(sessionId) {
    try {
        return {
            files: [],
            attempts: 0,
            ...JSON.parse(readFileSync(statePath(sessionId), 'utf8')),
        };
    } catch {
        return { files: [], attempts: 0 };
    }
}

export function saveState(sessionId, state) {
    writeFileSync(statePath(sessionId), JSON.stringify(state));
}

export function clearState(sessionId) {
    rmSync(statePath(sessionId), { force: true });
}

export const IGNORED_PREFIXES = [
    'vendor/',
    'node_modules/',
    'public/',
    'storage/',
    'bootstrap/cache/',
    '.git/',
];

export function isIgnored(file) {
    return (
        file.startsWith('..') ||
        IGNORED_PREFIXES.some((prefix) => file.startsWith(prefix))
    );
}

export const isPhp = (file) =>
    file.endsWith('.php') && !file.endsWith('.blade.php');
export const isFrontend = (file) =>
    /\.(vue|ts|tsx|js|jsx|mjs|cjs|css)$/.test(file);
