"""Extract a GitHub artifact only after the caller verifies its archive digest."""
import os
import pathlib
import stat
import sys
import zipfile

archive, destination = sys.argv[1:]
root = pathlib.Path(destination)
if root.exists():
    raise ValueError('HOLD_EXTRACTION_DESTINATION_EXISTS')
with zipfile.ZipFile(archive) as source:
    entries = source.infolist()
    if not 1 <= len(entries) <= 20002 or sum(e.file_size for e in entries) > 105_000_000:
        raise ValueError('HOLD_ARCHIVE_SIZE')
    names = set()
    for entry in entries:
        name = entry.filename
        pieces = name.rstrip('/').split('/')
        if (not name or name.startswith('/') or '\\' in name or ':' in name
                or any(p in ('', '.', '..') for p in pieces)
                or any(ord(c) < 32 or ord(c) == 127 for c in name)
                or name.casefold() in names):
            raise ValueError('HOLD_ARCHIVE_PATH')
        names.add(name.casefold())
        mode = entry.external_attr >> 16
        if stat.S_ISLNK(mode) or (stat.S_IFMT(mode) not in (0, stat.S_IFREG, stat.S_IFDIR)):
            raise ValueError('HOLD_ARCHIVE_TYPE')
        if not (name == 'manifest.json' or name.startswith('payload/')):
            raise ValueError('HOLD_ARCHIVE_EXTRA_FILE')
        if entry.file_size > 25 * 1024 * 1024 or entry.flag_bits & 1:
            raise ValueError('HOLD_ARCHIVE_ENTRY')
    root.mkdir(parents=True)
    for entry in entries:
        path = root.joinpath(*entry.filename.rstrip('/').split('/'))
        if entry.is_dir():
            path.mkdir(parents=True, exist_ok=True)
        else:
            path.parent.mkdir(parents=True, exist_ok=True)
            with path.open('xb') as out:
                out.write(source.read(entry))
            os.chmod(path, 0o644)
