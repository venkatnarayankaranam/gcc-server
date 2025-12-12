const fs = require('fs').promises;
const path = require('path');
const os = require('os');
const { exec, spawn } = require('child_process');

const TEMP_DIR = path.join(os.tmpdir(), 'local-runner');

const LANGUAGE_CONFIG = {
  c: {
    extension: '.c',
    compile: (file, output) => `gcc "${file}" -o "${output}"`,
    run: (output) => `${output}`,
  },
  cpp: {
    extension: '.cpp',
    compile: (file, output) => `g++ "${file}" -o "${output}"`,
    run: (output) => `${output}`,
  },
  python: {
    extension: '.py',
    compile: null,
    run: (file) => ['python', file],
  },
  java: {
    extension: '.java',
    compile: (file) => `javac "${file}"`,
    run: () => `java Main`,
  },
  javascript: {
    extension: '.js',
    compile: null,
    run: (file) => ['node', file],
  },
};

async function ensureTempDir() {
  await fs.mkdir(TEMP_DIR, { recursive: true });
}

async function createTempFolder() {
  const folderPath = path.join(TEMP_DIR, `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
  await fs.mkdir(folderPath, { recursive: true });
  return folderPath;
}

async function cleanupTempFolder(folderPath) {
  try {
    await fs.rm(folderPath, { recursive: true, force: true });
  } catch {}
}

function execPromise(command, options = {}) {
  return new Promise((resolve) => {
    exec(command, { ...options, maxBuffer: 10 * 1024 * 1024 }, (error, stdout, stderr) => {
      resolve({ error, stdout, stderr });
    });
  });
}

function runWithTimeout(command, args, input, cwd, timeoutMs) {
  return new Promise((resolve) => {
    const startTime = Date.now();
    const child = spawn(command, args, { cwd });

    let stdout = '';
    let stderr = '';
    let killed = false;

    const timeout = setTimeout(() => {
      killed = true;
      child.kill('SIGKILL');
    }, timeoutMs);

    child.stdout.on('data', (data) => { stdout += data.toString(); });
    child.stderr.on('data', (data) => { stderr += data.toString(); });

    child.on('close', (code) => {
      clearTimeout(timeout);
      resolve({ stdout: stdout.trim(), stderr: stderr.trim(), exitCode: killed ? -1 : code, timeMs: Date.now() - startTime, killed });
    });

    child.on('error', (error) => {
      clearTimeout(timeout);
      resolve({ stdout: '', stderr: error.message, exitCode: -1, timeMs: Date.now() - startTime, killed: false });
    });

    if (input) {
      child.stdin.write(input);
    }
    child.stdin.end();
  });
}

async function compileCode(language, folderPath, fileName, config) {
  if (!config.compile) return { success: true };

  const outputName = language === 'java' ? 'Main' : (os.platform() === 'win32' ? 'program.exe' : 'program');
  const compileCmd = config.compile(fileName, outputName);

  const { error, stdout, stderr } = await execPromise(compileCmd, { cwd: folderPath, timeout: 30000 });
  if (error || stderr) {
    return { success: false, error: stderr || stdout || (error && error.message) || 'Compilation failed' };
  }
  return { success: true, outputName };
}

async function runTestcase(language, folderPath, config, testcase, timeLimitMs, executableName) {
  const fileName = language === 'java' ? 'Main.java' : `program${config.extension}`;

  const useExe = executableName || fileName;
  let command = '';
  let args = [];

  if (config.compile) {
    if (language === 'java') {
      command = 'java';
      args = ['Main'];
    } else {
      command = os.platform() === 'win32' ? path.join(folderPath, useExe) : path.join('.', useExe);
      args = [];
    }
  } else {
    const runner = config.run(fileName);
    if (Array.isArray(runner)) {
      command = runner[0];
      args = runner.slice(1);
    } else {
      const parts = runner.split(' ');
      command = parts.shift();
      args = parts;
    }
  }

  const result = await runWithTimeout(command, args, testcase.input || '', folderPath, timeLimitMs + 2000);

  let status = 'passed';
  if (result.killed) status = 'timeout';
  else if (result.exitCode !== 0) status = 'runtime_error';
  else if ((result.stdout || '').trim() !== (testcase.expected || '').trim()) status = 'failed';

  return { id: testcase.id, stdout: result.stdout, stderr: result.stderr, exitCode: result.exitCode, status, timeMs: result.timeMs, memoryKb: 0 };
}

async function executeCode(language, code, testcases, timeLimitMs, memoryLimitMb) {
  await ensureTempDir();
  const folderPath = await createTempFolder();

  try {
    const config = LANGUAGE_CONFIG[language];
    if (!config) {
      return { verdict: 'compile_error', results: [{ id: '0', stderr: 'Unsupported language', status: 'failed' }] };
    }

    const fileName = language === 'java' ? 'Main.java' : `program${config.extension}`;
    const filePath = path.join(folderPath, fileName);
    await fs.writeFile(filePath, code);

    const compileResult = await compileCode(language, folderPath, fileName, config);
    if (!compileResult.success) {
      return {
        verdict: 'compile_error',
        results: [{ id: '0', stdout: '', stderr: compileResult.error, exitCode: 1, status: 'compile_error', timeMs: 0, memoryKb: 0 }],
      };
    }

    const executableName = compileResult.outputName || fileName;
    const results = [];
    let allPassed = true;
    let hasTimeout = false;
    let hasRuntimeError = false;

    for (const testcase of testcases) {
      const result = await runTestcase(language, folderPath, config, testcase, timeLimitMs, executableName);
      results.push(result);
      if (result.status !== 'passed') {
        allPassed = false;
        if (result.status === 'timeout') hasTimeout = true;
        if (result.status === 'runtime_error') hasRuntimeError = true;
      }
    }

    let verdict = 'accepted';
    if (!allPassed) {
      if (hasTimeout) verdict = 'timeout';
      else if (hasRuntimeError) verdict = 'runtime_error';
      else verdict = 'wrong_answer';
    }

    return { verdict, results };
  } finally {
    await cleanupTempFolder(folderPath);
  }
}

module.exports = { executeCode };
