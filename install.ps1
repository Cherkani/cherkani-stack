$ErrorActionPreference = 'Stop'
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw 'Install Node.js 18 or newer first.' }
& node (Join-Path $PSScriptRoot 'bin/cherkani-stack.mjs') setup @args
exit $LASTEXITCODE
