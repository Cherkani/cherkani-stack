#!/usr/bin/env python3
"""Study a local reference video and create evidence for an editorial review."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
from datetime import datetime, timezone


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path, nargs='?')
    parser.add_argument('--init-knowledge', action='store_true')
    parser.add_argument('--knowledge', type=Path, default=Path(os.environ.get(
        'CSTACK_VIDEO_KNOWLEDGE', str(Path(os.environ.get(
            'CSTACK_VIDEO_LIBRARY', '~/Documents/video-library')).expanduser() / 'knowledge'))).expanduser())
    parser.add_argument('--start', type=float)
    parser.add_argument('--end', type=float)
    parser.add_argument('--profile', action='store_true', help='also run Ripple style measurements')
    args = parser.parse_args()
    root = args.knowledge.expanduser().resolve()
    root.mkdir(parents=True, exist_ok=True)
    handbook = Path(__file__).resolve().parent.parent / 'references/video-editing-handbook.md'
    if handbook.is_file() and not (root / 'handbook.md').exists():
        shutil.copyfile(handbook, root / 'handbook.md')
    if args.init_knowledge:
        if not (root / 'index.json').exists():
            (root / 'index.json').write_text('[]\n', encoding='utf-8')
        print(root)
        return 0
    if args.source is None:
        parser.error('A local source file is required.')
    source = args.source.expanduser().resolve()
    if not source.is_file():
        parser.error('Provide an accessible local video file. For social links, supply an authorized local copy.')
    if args.start is not None and args.start < 0 or args.end is not None and args.end <= (args.start or 0):
        parser.error('Invalid time range')
    analyzer = Path.home() / '.agents/skills/analyze-video-editing/scripts/video_analyzer.py'
    if not analyzer.is_file():
        parser.error('Install the analyze-video-editing skill first.')
    digest = hashlib.sha256()
    with source.open('rb') as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b''):
            digest.update(chunk)
    sha = digest.hexdigest()
    stamp = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%fZ')
    study = root / 'studies' / f'{sha[:12]}-{stamp}'
    study.mkdir(parents=True)
    evidence = study / 'evidence'
    default_python = analyzer.resolve().parents[5] / 'analyzer-env/bin/python'
    local_python = Path(os.environ.get('CSTACK_ANALYZER_PYTHON', str(default_python))).expanduser()
    runner = [str(local_python)] if local_python.is_file() else ['uv', 'run']
    command = [*runner, str(analyzer), 'analyze', str(source), '--work-dir', str(evidence)]
    if args.start is not None:
        command += ['--start', str(args.start)]
    if args.end is not None:
        command += ['--end', str(args.end)]
    with (study / 'analysis.log').open('w') as log:
        result = subprocess.run(command, stdout=log, stderr=subprocess.STDOUT)
    if result.returncode:
        print(f'Analysis failed. See {study / "analysis.log"}', file=sys.stderr)
        return result.returncode
    if args.profile:
        result = subprocess.run(['ripple', 'study', str(source), '--out', str(study / 'ripple')],
                                capture_output=True, text=True)
        (study / 'ripple-profile.json').write_text(result.stdout or '{}', encoding='utf-8')
        if result.returncode:
            (study / 'ripple-error.log').write_text(result.stderr, encoding='utf-8')
            print('Ripple profile failed; primary analysis is available.', file=sys.stderr)
    record = {'source': str(source), 'sha256': sha, 'start': args.start, 'end': args.end,
              'created': stamp, 'status': 'needs-visual-review', 'directory': str(study)}
    (study / 'source.json').write_text(json.dumps(record, indent=2) + '\n')
    (study / 'study.md').write_text(
        '# Reference study\n\nStatus: needs visual review\n\n'
        'Inspect evidence/contact-sheet.jpg, frames and strips. Review audio when available.\n'
        'Record observed timestamps, shot changes, transitions, motion, text, sound and story purpose.\n'
        'Separate measurements from interpretation and mark unknowns.\n\n'
        '| Time | Observed technique | Story purpose | How to apply | Confidence |\n'
        '|---|---|---|---|---|\n\n'
        '## Reusable lessons\n\n## Suggested original travel edit\n\n'
        '## User-approved preferences\n', encoding='utf-8')
    index = root / 'index.json'
    entries = json.loads(index.read_text()) if index.exists() else []
    entries.append(record)
    temp = root / 'index.json.tmp'
    temp.write_text(json.dumps(entries, indent=2) + '\n')
    temp.replace(index)
    print(json.dumps({'study': str(study), 'status': record['status'],
                      'next': 'Inspect evidence and complete study.md with Codex.'}, indent=2))
    return 0


if __name__ == '__main__':
    try:
        sys.exit(main())
    except (OSError, ValueError, subprocess.SubprocessError) as exc:
        print(f'Study failed: {exc}', file=sys.stderr)
        sys.exit(1)
