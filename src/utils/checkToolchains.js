const { spawnSync } = require('child_process');

const TOOL_COMMANDS = [
  { name: 'gcc', args: ['--version'] },
  { name: 'g++', args: ['--version'] },
  { name: 'javac', args: ['-version'] },
  { name: 'java', args: ['-version'] },
  { name: 'python', args: ['--version'] },
  { name: 'node', args: ['--version'] }
];

function checkTool(command, args) {
  const result = spawnSync(command, args, {
    shell: true,
    encoding: 'utf8'
  });

  if (result.error && result.error.code === 'ENOENT') {
    return { available: false, version: null, output: null };
  }

  const output = (result.stdout || '') + (result.stderr || '');
  const firstLine = output.split(/\r?\n/).find(Boolean) || null;
  const success = result.status === 0 || result.status === null;

  return { available: success, version: firstLine, output: output.trim() || null };
}

function checkToolchains() {
  return TOOL_COMMANDS.map(tool => ({
    name: tool.name,
    ...checkTool(tool.name, tool.args)
  }));
}

module.exports = { checkToolchains };
