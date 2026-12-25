# Managed video library

The library stores reusable technical metadata and user annotations in SQLite.
It detects candidate scene boundaries with FFmpeg. Semantic descriptions and
tags currently come from the user or Codex after inspecting footage. The CLI
does not run a vision model or provide a library UI.

## Locations

Default root `~/Documents/video-library/` for the database, media and generated working files. Set `CSTACK_VIDEO_LIBRARY` to choose another default.

```text
video-library/
  library.sqlite3   # metadata, source history and scene ranges
  incoming/         # new footage grouped by trip and day
  media/            # managed originals with stable names
  assets/           # reusable supporting assets
  boards/           # selection boards and thumbnails
  knowledge/        # reference studies and handbook
  projects/         # suggested location for editable projects
  exports/          # suggested location for rendered videos
```

Index a specific trip under `incoming/` or an external source folder. Keep the library root outside the folder being indexed. Store editing software under `~/Tools/video-tools/`. Catalog boards use `boards/` by default. Studies use `knowledge/` by default. Save editing projects and exports in the indicated folders when creating them. Explicit output paths can override these locations. Use `--library /path/to/library`
before the action to choose another root. Back up the database and media
together. Do not edit managed files in place.

## Index and review

```sh
cherkani-stack video library index ./Italy-trip --trip "Italy 2026" --tag travel
cherkani-stack video library search --trip "Italy 2026"
```

Subfolder names such as `Day-1` become day labels. Use `--day "Day-1"` to
set one label for an entire import. Identical content is reused by SHA-256.
The original context is retained on duplicate imports. Use `annotate` to
correct a video's context or add tags. IDs below are examples. Use a unique
prefix returned by search.

```sh
cherkani-stack video library annotate VIDEO_ID --day "Day-2" \
  --description "Snowy mountain road" --tag snow --tag mountains
cherkani-stack video library annotate VIDEO_ID --start 4.2 --end 7.8 \
  --description "Snow appears during a forward pan" --tag snow
```

Video tags supplied to `annotate` replace existing video tags. Scene tags
apply to the annotated range. Indexing measures cuts and file properties.
Codex must inspect frames and audio to describe content accurately.

## Archive reviewed videos

```sh
cherkani-stack video library archive VIDEO_ID --name "Italy-Day2-Snow-Road"
```

This copies the reviewed file to `media/`, verifies its content hash, records
its managed path and marks it read-only where supported. The name includes
the full content hash for stable identity. Original filenames and source
paths remain recorded. To remove the incoming copy after verified archival,
explicitly use `archive VIDEO_ID --move` on the first archive operation.
If removal fails, the source remains. Check backups before moving originals.
The CLI refuses to rename managed files. Read-only file permissions do not
prevent the directory owner from renaming or deleting files through the OS.

```mermaid
flowchart TD
  A["Incoming folder + trip and day"] --> B["Hash and inspect"]
  B --> C["Reuse or store technical metadata"]
  C --> D["Review descriptions and tags"]
  D --> E["Archive with stable name"]
  E --> F["Verify copy and update SQLite"]
  F --> G{"Move requested?"}
  G -->|Yes| H["Remove verified incoming copy"]
  G -->|No| I["Keep incoming copy"]
  F --> J["Search saved ranges"]
```

## Reuse

```sh
cherkani-stack video library search --tag snow --tag desert
cherkani-stack video library search --trip "Italy 2026" --day "Day-2"
cherkani-stack video library verify
```

Multiple tags use AND matching within a video or annotated scene combined with
its video tags. Search returns source paths and candidate time ranges as JSON.
A new edit can use these records without repeating analysis. This initial
search is keyword based. Semantic embeddings, automated visual classification
and an interactive library UI remain future work.
