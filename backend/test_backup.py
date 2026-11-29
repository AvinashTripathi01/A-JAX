import sqlite3
import pytest
from scripts.backup import backup


def test_backup_is_consistent_and_does_not_overwrite(tmp_path):
    src = tmp_path / "source.sqlite3"
    dst = tmp_path / "backup.sqlite3"
    with sqlite3.connect(src) as c:
        c.execute("CREATE TABLE records(value INTEGER)")
        c.execute("INSERT INTO records VALUES (42)")
    backup(src, dst)
    with sqlite3.connect(dst) as c:
        assert c.execute("SELECT value FROM records").fetchone()[0] == 42
    with pytest.raises(FileExistsError):
        backup(src, dst)
    with pytest.raises(ValueError):
        backup(src, src)
