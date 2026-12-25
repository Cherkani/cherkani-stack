#!/usr/bin/env python3
"""Local video catalog. Index first, annotate, then explicitly archive reviewed files."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import sqlite3
import subprocess
import sys
import tempfile

VIDEO = {'.mp4', '.mov', '.mkv', '.webm', '.avi', '.m4v', '.mts'}
DEFAULT = Path(os.environ.get('CSTACK_VIDEO_LIBRARY', '~/Documents/video-library')).expanduser()


def digest(path):
    h = hashlib.sha256()
    with path.open('rb') as f:
        for block in iter(lambda: f.read(1024 * 1024), b''):
            h.update(block)
    return h.hexdigest()


def connect(root):
    root.mkdir(parents=True, exist_ok=True)
    for name in ('incoming', 'media', 'assets', 'boards', 'knowledge', 'projects', 'exports'):
        (root / name).mkdir(exist_ok=True)
    db = sqlite3.connect(root / 'library.sqlite3')
    db.row_factory = sqlite3.Row
    db.executescript("""
    PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS videos (
      id TEXT PRIMARY KEY, source TEXT NOT NULL, managed TEXT,
      original_name TEXT NOT NULL, trip TEXT NOT NULL DEFAULT '',
      day TEXT NOT NULL DEFAULT '', description TEXT NOT NULL DEFAULT '',
      tags TEXT NOT NULL DEFAULT '[]', status TEXT NOT NULL DEFAULT 'indexed',
      technical TEXT NOT NULL, analysis_version TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS scenes (
      video_id TEXT NOT NULL REFERENCES videos(id), start REAL NOT NULL,
      end REAL NOT NULL, description TEXT NOT NULL DEFAULT '',
      tags TEXT NOT NULL DEFAULT '[]', PRIMARY KEY(video_id, start));
    CREATE TABLE IF NOT EXISTS origins (
      video_id TEXT NOT NULL REFERENCES videos(id), path TEXT NOT NULL,
      PRIMARY KEY(video_id, path));
    """)
    return db


def analyze(path):
    probe = subprocess.run(['ffprobe', '-v', 'error', '-show_streams', '-show_format',
                            '-of', 'json', str(path)], capture_output=True, text=True, check=True)
    info = json.loads(probe.stdout)
    stream = next((s for s in info['streams'] if s.get('codec_type') == 'video'), None)
    if not stream:
        raise ValueError('No video stream')
    duration = float(info['format']['duration'])
    if duration <= 0:
        raise ValueError('Invalid duration')
    # Candidate cuts are technical boundaries, not semantic descriptions.
    result = subprocess.run(['ffmpeg', '-nostdin', '-hide_banner', '-i', str(path),
                             '-vf', "select=gt(scene\\,0.35),showinfo",
                             '-an', '-f', 'null', '-'], capture_output=True, text=True, check=True)
    cuts = sorted({float(t) for t in re.findall(r'pts_time:([\d.]+)', result.stderr)
                   if 0 < float(t) < duration})
    points = [0.0, *cuts, duration]
    technical = dict(duration=duration, width=stream.get('width'), height=stream.get('height'),
                     frame_rate=stream.get('avg_frame_rate'),
                     has_audio=any(s.get('codec_type') == 'audio' for s in info['streams']))
    return technical, list(zip(points, points[1:]))


def tags(value):
    return sorted({str(x).strip().lower() for x in value if str(x).strip()})


def index(db, root, args):
    folder = args.folder.expanduser().resolve()
    if not folder.is_dir():
        raise ValueError('Source folder does not exist')
    if folder == root or root.is_relative_to(folder):
        raise ValueError('Keep the library outside the source folder')
    for path in sorted(folder.rglob('*')):
        if path.is_symlink() or not path.is_file() or path.suffix.lower() not in VIDEO:
            continue
        try:
            key = digest(path)
            row = db.execute('SELECT id FROM videos WHERE id=?', (key,)).fetchone()
            if row:
                db.execute('INSERT OR IGNORE INTO origins VALUES (?,?)', (key, str(path)))
                db.commit()
                print('Reused', key[:12], path.name)
                continue
            technical, scenes = analyze(path)
            # Reject files changed while the analysis ran.
            if digest(path) != key:
                raise ValueError('File changed during analysis')
            relative = path.relative_to(folder)
            day = args.day or (relative.parts[0] if len(relative.parts) > 1 else '')
            with db:
                db.execute('INSERT INTO videos VALUES (?,?,?,?,?,?,?,?,?,?,?)',
                           (key, str(path), None, path.name, args.trip, day, '',
                            json.dumps(tags(args.tag)), 'indexed', json.dumps(technical), 'technical-v1'))
                db.execute('INSERT INTO origins VALUES (?,?)', (key, str(path)))
                db.executemany('INSERT INTO scenes(video_id,start,end) VALUES (?,?,?)',
                               [(key, a, b) for a, b in scenes])
            print('Indexed', key[:12], path.name, f'({len(scenes)} candidate scenes)')
        except (OSError, ValueError, KeyError, subprocess.CalledProcessError) as exc:
            print('Skipped', path, str(exc)[:200], file=sys.stderr)


def get_video(db, prefix):
    rows = db.execute('SELECT * FROM videos WHERE id LIKE ?', (prefix + '%',)).fetchall()
    if len(rows) != 1:
        raise ValueError('Use a unique video ID or hash prefix')
    return rows[0]


def annotate(db, args):
    row = get_video(db, args.id)
    key = row['id']
    if (args.start is None) != (args.end is None):
        raise ValueError('Supply both --start and --end for a scene annotation')
    if args.start is not None:
        duration = json.loads(row['technical'])['duration']
        if not 0 <= args.start < args.end <= duration:
            raise ValueError('Scene range is outside the video')
        with db:
            db.execute("""INSERT INTO scenes(video_id,start,end,description,tags) VALUES (?,?,?,?,?)
                       ON CONFLICT(video_id,start) DO UPDATE SET end=excluded.end,
                       description=excluded.description,tags=excluded.tags""",
                       (key, args.start, args.end, args.description or '', json.dumps(tags(args.tag))))
        print('Updated scene', key[:12], args.start, args.end)
        return
    with db:
        db.execute("""UPDATE videos SET trip=?,day=?,description=?,tags=?,status='reviewed' WHERE id=?""",
                   (args.trip if args.trip is not None else row['trip'],
                    args.day if args.day is not None else row['day'],
                    args.description if args.description is not None else row['description'],
                    json.dumps(tags(args.tag) if args.tag else json.loads(row['tags'])), key))
    print('Reviewed', key[:12])


def archive(db, root, args):
    row = get_video(db, args.id)
    if row['status'] not in ('reviewed', 'archived'):
        raise ValueError('Annotate and review the video before archiving')
    if row['managed']:
        print('Already managed', root / row['managed'])
        return
    source = Path(row['source'])
    if source.is_symlink() or not source.is_file() or digest(source) != row['id']:
        raise ValueError('Source missing, changed or symlinked')
    before = source.stat()
    folder = root / 'media'
    folder.mkdir(exist_ok=True)
    # Stable content ID prevents collisions. Original name remains in the catalog.
    proposed = args.name or '-'.join(filter(None, (row['trip'], row['day'], Path(row['original_name']).stem)))
    label = re.sub(r'[^a-zA-Z0-9_-]+', '-', proposed).strip('-')[:80] or 'video'
    dest = folder / (row['id'] + '_' + label + source.suffix.lower())
    if dest.exists():
        raise ValueError('Destination already exists; inspect it before retrying')
    fd, temp = tempfile.mkstemp(prefix='.import-', dir=folder)
    os.close(fd)
    temp = Path(temp)
    try:
        shutil.copy2(source, temp)
        if digest(temp) != row['id']:
            raise ValueError('Copy verification failed')
        # Exclusive link avoids replacing an existing managed file.
        os.link(temp, dest)
    finally:
        temp.unlink(missing_ok=True)
    try:
        with db:
            db.execute("UPDATE videos SET managed=?, status='archived' WHERE id=?",
                       (str(dest.relative_to(root)), row['id']))
    except Exception:
        dest.unlink(missing_ok=True)
        raise
    # Advisory protection. Filesystem owners can still rename or change permissions.
    try:
        dest.chmod(dest.stat().st_mode & ~0o222)
    except OSError:
        print('Warning: could not mark managed file read-only', file=sys.stderr)
    print('Archived', dest)
    if args.move:
        try:
            after = source.stat()
            if (before.st_dev, before.st_ino, before.st_size, before.st_mtime_ns) != (
                after.st_dev, after.st_ino, after.st_size, after.st_mtime_ns) or digest(source) != row['id']:
                raise ValueError('Source changed; retained original')
            source.unlink()
            print('Removed verified source', source)
        except (OSError, ValueError) as exc:
            print('Source retained:', exc, file=sys.stderr)


def search(db, root, args):
    wanted = set(tags(args.tag))
    for row in db.execute('SELECT * FROM videos ORDER BY original_name'):
        if args.trip and args.trip.casefold() not in row['trip'].casefold():
            continue
        if args.day and args.day.casefold() != row['day'].casefold():
            continue
        scenes = db.execute('SELECT * FROM scenes WHERE video_id=? ORDER BY start', (row['id'],)).fetchall()
        video_tags = set(json.loads(row['tags']))
        matches = []
        for scene in scenes:
            combined = video_tags | set(json.loads(scene['tags']))
            text = ' '.join((row['original_name'], row['trip'], row['day'], row['description'],
                             scene['description'], *combined)).casefold()
            if wanted <= combined and (not args.query or all(w in text for w in args.query.casefold().split())):
                matches.append(dict(start=scene['start'], end=scene['end'],
                                    description=scene['description'], tags=json.loads(scene['tags'])))
        if matches:
            print(json.dumps(dict(id=row['id'], name=row['original_name'], trip=row['trip'],
                                  day=row['day'], description=row['description'], tags=sorted(video_tags),
                                  status=row['status'], path=str(root / row['managed']) if row['managed'] else row['source'],
                                  scenes=matches), ensure_ascii=False))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--library', type=Path, default=DEFAULT)
    sub = parser.add_subparsers(dest='action', required=True)
    p = sub.add_parser('index')
    p.add_argument('folder', type=Path)
    p.add_argument('--trip', default='')
    p.add_argument('--day', default='')
    p.add_argument('--tag', action='append', default=[])
    p = sub.add_parser('annotate')
    p.add_argument('id')
    p.add_argument('--trip')
    p.add_argument('--day')
    p.add_argument('--description')
    p.add_argument('--tag', action='append', default=[])
    p.add_argument('--start', type=float)
    p.add_argument('--end', type=float)
    p = sub.add_parser('archive')
    p.add_argument('id')
    p.add_argument('--name', help='Meaningful name label chosen before archiving')
    p.add_argument('--move', action='store_true', help='Remove source after verified archive copy')
    p = sub.add_parser('search')
    p.add_argument('query', nargs='?', default='')
    p.add_argument('--tag', action='append', default=[])
    p.add_argument('--trip', default='')
    p.add_argument('--day', default='')
    sub.add_parser('verify')
    args = parser.parse_args()
    root = args.library.expanduser().resolve()
    db = connect(root)
    try:
        if args.action == 'index':
            index(db, root, args)
        elif args.action == 'annotate':
            annotate(db, args)
        elif args.action == 'archive':
            archive(db, root, args)
        elif args.action == 'search':
            search(db, root, args)
        else:
            failed = False
            for row in db.execute('SELECT * FROM videos'):
                path = root / row['managed'] if row['managed'] else Path(row['source'])
                if not path.is_file() or digest(path) != row['id']:
                    print('Missing or changed:', path, file=sys.stderr)
                    failed = True
            if failed:
                return 1
            print('All catalog files verified')
    finally:
        db.close()
    return 0


if __name__ == '__main__':
    try:
        sys.exit(main())
    except (OSError, ValueError, sqlite3.Error, subprocess.CalledProcessError) as exc:
        print('Library error:', exc, file=sys.stderr)
        sys.exit(1)
