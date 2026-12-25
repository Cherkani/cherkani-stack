#!/usr/bin/env python3
"""Build a local, offline media selection board. Originals are never modified."""
import argparse
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import subprocess
import sys
from uuid import uuid4

VIDEO = {'.mp4', '.mov', '.mkv', '.webm', '.avi', '.m4v', '.mts'}
IMAGE = {'.jpg', '.jpeg', '.png', '.webp', '.bmp', '.tif', '.tiff'}


def run(args):
    return subprocess.run(args, capture_output=True, text=True, check=True).stdout


def write_json(path, value):
    path.write_text(json.dumps(value, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')


def scan(source, out):
    if not source.is_dir():
        raise ValueError(f'Not a folder: {source}')
    thumbs = out / 'previews'
    thumbs.mkdir(parents=True, exist_ok=True)
    files = []
    for folder, dirs, names in os.walk(source):
        dirs[:] = sorted(d for d in dirs if not d.startswith('.') and
                         (Path(folder) / d).resolve() != out)
        files.extend(Path(folder) / n for n in sorted(names)
                     if Path(n).suffix.lower() in VIDEO | IMAGE)
    items = []
    for i, path in enumerate(files, 1):
        key = f'clip-{i:04d}'
        kind = 'video' if path.suffix.lower() in VIDEO else 'image'
        item = dict(id=key, name=str(path.relative_to(source)), path=str(path.resolve()),
                    url=path.resolve().as_uri(), kind=kind, previews=[], description='',
                    suggestion='', notes='', duration=None)
        try:
            info = json.loads(run(['ffprobe', '-v', 'error', '-show_streams',
                                   '-show_format', '-of', 'json', str(path)]))
            stream = next(s for s in info['streams'] if s.get('codec_type') == 'video')
            item['width'] = stream.get('width')
            item['height'] = stream.get('height')
            duration = float(info.get('format', {}).get('duration') or 0)
            if kind == 'video':
                item['duration'] = duration
            times = [0] if kind == 'image' or duration <= 0 else [duration * f for f in (0.1, 0.5, 0.9)]
            for j, t in enumerate(times):
                dest = thumbs / f'{key}-{j}.jpg'
                cmd = ['ffmpeg', '-nostdin', '-v', 'error', '-y']
                if kind == 'video':
                    cmd += ['-ss', str(t)]
                cmd += ['-i', str(path), '-frames:v', '1', '-vf', 'scale=480:360:force_original_aspect_ratio=decrease',
                        '-q:v', '3', str(dest)]
                run(cmd)
                item['previews'].append(dict(src=f'previews/{dest.name}', time=round(t, 2)))
        except (subprocess.CalledProcessError, ValueError, KeyError, StopIteration) as exc:
            item['error'] = str(exc)[:400]
        items.append(item)
    write_json(out / 'catalog.json', {'source': str(source), 'items': items})
    return len(items)


def render(out):
    data = json.loads((out / 'catalog.json').read_text(encoding='utf-8'))
    template = Path(__file__).with_name('video-board.html').read_text(encoding='utf-8')
    payload = json.dumps(data, ensure_ascii=True).replace('<', '\\u003c')
    (out / 'index.html').write_text(template.replace('/*CATALOG*/null', payload), encoding='utf-8')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path, nargs='?')
    parser.add_argument('--output', type=Path)
    parser.add_argument('--render-only', action='store_true')
    args = parser.parse_args()
    if args.render_only and args.output is None:
        parser.error('--render-only requires --output')
    library = Path(os.environ.get('CSTACK_VIDEO_LIBRARY', '~/Documents/video-library')).expanduser()
    default = library / 'boards' / (datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ') + '-' + uuid4().hex[:8])
    out = (args.output or default).expanduser().resolve()
    out.mkdir(parents=True, exist_ok=True)
    if not args.render_only:
        if args.source is None:
            parser.error('source is required unless --render-only is used')
        source = args.source.expanduser().resolve()
        if out == source:
            parser.error('output must differ from source')
        if (out / 'catalog.json').exists():
            parser.error('catalog already exists; use a new output folder or --render-only')
        count = scan(source, out)
        print(f'Indexed {count} files')
    render(out)
    print(out / 'index.html')


if __name__ == '__main__':
    try:
        main()
    except (OSError, ValueError, subprocess.CalledProcessError) as exc:
        print(f'Catalog failed: {exc}', file=sys.stderr)
        sys.exit(1)
