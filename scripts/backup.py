"""Consistent local SQLite backup; refuses to overwrite an existing destination."""

import argparse
from pathlib import Path
import sqlite3


def backup(source: Path, destination: Path):
    source = source.expanduser().resolve()
    destination = destination.expanduser().resolve()
    if not source.is_file():
        raise FileNotFoundError(source)
    if source == destination:
        raise ValueError("Backup destination must differ from the database")
    with destination.open("xb"):
        pass
    try:
        with sqlite3.connect(source.as_uri() + "?mode=ro", uri=True) as src:
            with sqlite3.connect(destination) as dst:
                src.backup(dst)
    except Exception:
        destination.unlink(missing_ok=True)
        raise


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", type=Path)
    parser.add_argument(
        "--source",
        type=Path,
        default=Path(__file__).resolve().parents[1] / "data/local/ajax.sqlite3",
    )
    args = parser.parse_args()
    backup(args.source, args.destination)
    print(f"Backup created: {args.destination.resolve()}")
