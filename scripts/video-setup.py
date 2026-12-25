#!/usr/bin/env python3
"""Install pinned video skills and their local analysis runtime."""
import argparse
import json
import os
from pathlib import Path
import subprocess
import sys

SOURCES = {
    'analyzer': ('https://github.com/gitethanwoo/video-editing.git', '8b633c2d698410e523f95335aa6433766264cc7f'),
    'cinematic': ('https://github.com/qingyunAGI/qingyun-cine-skill.git', '7104a5b3be6fc832e25ed4beb352556c52242573'),
    'ripple': ('https://github.com/conmeara/ripple.git', '2ef88ed5fce6dd2896ef250da1c7ca2d34eca4c4'),
    'remotion': ('https://github.com/remotion-dev/agent-plugin.git', 'ec5f72d2583e9550978b26e838e16c3f295d1264'),
    'open-edits': ('https://github.com/kevinbadi/open-edits.git', '7fbd74651ea945711792b207e8a9f0a167f78132'),
    'vidmoat': ('https://github.com/vidmoat/skills.git', 'ec2c2a944a2d4524d4b3affc6af315511946d6b5'),
}

VIDMOAT_SKILLS = ('audio-ducking', 'caption-styling', 'production-motion',
                  'pacing', 'music-bed', 'sound-designer', 'vlog-editor',
                  'colourist', 'j-l-cuts', 'motion-graphics')


def run(*args):
    subprocess.run([str(a) for a in args], check=True)


def link(source, target):
    if target.is_symlink() or target.exists():
        if target.resolve() == source.resolve():
            return
        print(f'Preserving existing {target}')
        return
    target.parent.mkdir(parents=True, exist_ok=True)
    target.symlink_to(source, target_is_directory=source.is_dir())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--tools', type=Path, help='Installation folder (default ~/Tools/video-tools)')
    parser.add_argument('--register-codex', action='store_true',
                        help='Register local Orkas and Kdenlive MCP servers if absent')
    args = parser.parse_args()
    base = (args.tools or Path('~/Tools/video-tools')).expanduser().resolve()
    legacy = Path.home() / 'Documents/Codex/video-tools'
    if args.tools is None and not base.exists() and legacy.is_dir():
        print('Preserving the existing video tools installation at', legacy)
        base = legacy.resolve()
    sources = base / 'skill-sources'
    sources.mkdir(parents=True, exist_ok=True)
    for name, (url, revision) in SOURCES.items():
        path = sources / name
        if path.exists():
            print(f'Using existing {path}; inspect it before updating.')
            continue
        tmp = sources / (name + '.installing')
        if tmp.exists():
            raise RuntimeError(f'Inspect existing partial installation {tmp}')
        run('git', 'clone', '--no-checkout', url, tmp)
        run('git', '-C', tmp, 'checkout', '--detach', revision)
        tmp.rename(path)
    skills = Path.home() / '.agents/skills'
    for group in ('analyzer/skills', 'remotion/skills'):
        for path in (sources / group).iterdir():
            if (path / 'SKILL.md').is_file():
                link(path, skills / path.name)
    link(sources / 'cinematic', skills / 'qingyun-cine-skill')
    link(sources / 'ripple/skills/ripple', skills / 'ripple')
    link(sources / 'ripple/bin/ripple', Path.home() / '.local/bin/ripple')
    link(sources / 'open-edits/skills/reverse-engineer', skills / 'reverse-engineer')
    for name in VIDMOAT_SKILLS:
        group = 'core' if name in ('audio-ducking', 'caption-styling') else 'vidmoat'
        link(sources / 'vidmoat/skills' / group / name, skills / name)
    env = base / 'analyzer-env'
    if not (env / 'bin/python').is_file():
        run(sys.executable, '-m', 'venv', env)
        run(env / 'bin/python', '-m', 'pip', 'install', 'librosa>=0.11,<0.12',
            'numpy>=2,<3', 'opencv-python-headless>=4.11,<5', 'soundfile>=0.13,<0.14',
            'Pillow>=10,<13')
    elif subprocess.run([str(env / 'bin/python'), '-c', 'import PIL'],
                        capture_output=True).returncode:
        if subprocess.run([str(env / 'bin/python'), '-m', 'pip', '--version'],
                          capture_output=True).returncode == 0:
            run(env / 'bin/python', '-m', 'pip', 'install', 'Pillow>=10,<13')
        else:
            run('uv', 'pip', 'install', '--python', env / 'bin/python', 'Pillow>=10,<13')
    # Keep npm dependencies inside the tools directory.
    if not (base / 'node_modules/.bin/ovs').is_file():
        run('npm', 'install', '--prefix', base, '--no-audit', '--no-fund',
            '@orkas-ai/video-studio@2026.12.24', 'remotion@4.0.551',
            '@remotion/cli@4.0.551', '@remotion/transitions@4.0.551', '@remotion/media@4.0.551')
    for name in ('ovs', 'ovs-mcp', 'remotion'):
        link(base / 'node_modules/.bin' / name, Path.home() / '.local/bin' / name)
    # Install Orkas skills into a staging directory, then preserve existing skills.
    orkas_skills = base / 'orkas-skills'
    if not orkas_skills.exists():
        run(base / 'node_modules/.bin/ovs', 'skills', '--install', '--target', 'codex',
            '--dir', orkas_skills)
    for path in orkas_skills.iterdir():
        if (path / 'SKILL.md').is_file():
            link(path, skills / path.name)
    bridge = base / 'kdenlive-mcp' if (base / 'kdenlive-mcp').exists() else sources / 'kdenlive-mcp'
    if not bridge.exists():
        run('git', 'clone', '--no-checkout', 'https://github.com/SrijanCherupally/kdenlive-mcp.git', bridge)
        run('git', '-C', bridge, 'checkout', '--detach', '3bcb254871a054e60275a2174149a59253983b02')
    if args.register_codex:
        listed = json.loads(subprocess.check_output(['codex', 'mcp', 'list', '--json'], text=True))
        names = {item['name'] for item in listed}
        if 'ovs' not in names:
            run('codex', 'mcp', 'add', 'ovs', '--', base / 'node_modules/.bin/ovs-mcp')
        if 'kdenlive' not in names:
            run('codex', 'mcp', 'add', 'kdenlive', '--', 'node', bridge / 'bin/kdenlive-mcp.mjs')
    print('Skills and local editing tools installed. Restart Codex.')
    print('Run ripple doctor for optional local media dependencies.')


if __name__ == '__main__':
    try:
        main()
    except (OSError, RuntimeError, subprocess.CalledProcessError) as exc:
        print(f'Video setup failed: {exc}', file=sys.stderr)
        sys.exit(1)
