"""Root-scoped backup exclusions for live Chromium user-data dirs and the secret caches (#138599).

Both Chromium user-data dirs are created at a profile's home root by different browser backends:
``chrome-debug/`` by ``hermes browser connect`` (``browser_connect.chrome_debug_data_dir``) and
``browser_profiles/`` by the Browser Use CLI backend. They hold Login Data / Cookies, so they must
never enter an archive, while a skill's same-named directory is user data.
"""

from pathlib import Path


def _tree(root: Path, rels) -> None:
    for rel in rels:
        f = root / rel
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text("x")


def _selected_with_skipped(root: Path, tmp_path: Path) -> tuple[set[str], set[str]]:
    from hermes_cli.backup import _iter_backup_files

    skipped: set[str] = set()
    selected = {str(rel) for _, rel in _iter_backup_files(root, tmp_path / "out.zip", skipped)}
    return selected, skipped


def test_chrome_debug_profiles_are_pruned_only_at_home_roots(tmp_path):
    root = tmp_path / ".hermes"
    root.mkdir()
    pruned = {
        "chrome-debug/Default/Login Data",
        "chrome-debug/Default/Network/Cookies",
        "profiles/coder/chrome-debug/Default/Cookies",
    }
    kept = {"skills/example/chrome-debug/notes.md"}
    _tree(root, [*pruned, *kept])

    selected, skipped = _selected_with_skipped(root, tmp_path)

    assert {str(Path(rel)) for rel in pruned}.isdisjoint(selected)
    assert {str(Path(rel)) for rel in kept} <= selected
    # Recorded as skipped directories, not merely filtered file by file: a future implementation that
    # walked the live profile before dropping its files would no longer prune the tree at all.
    assert str(Path("chrome-debug")) in skipped
    assert str(Path("profiles/coder/chrome-debug")) in skipped


def test_browser_use_profiles_and_secret_caches_remain_excluded(tmp_path):
    from hermes_cli.home_data_layout import SECRET_CACHE_FILES

    root = tmp_path / ".hermes"
    root.mkdir()
    pruned = {
        "browser_profiles/browser-use-default/Default/Login Data",
        "profiles/coder/browser_profiles/browser-use-default/Default/Cookies",
        *SECRET_CACHE_FILES,
        *(f"profiles/coder/{name}" for name in SECRET_CACHE_FILES),
    }
    kept = {
        "skills/example/browser_profiles/notes.md",
        *(f"skills/example/{name}" for name in SECRET_CACHE_FILES),
    }
    _tree(root, [*pruned, *kept])

    selected, skipped = _selected_with_skipped(root, tmp_path)

    assert {str(Path(rel)) for rel in pruned}.isdisjoint(selected)
    assert {str(Path(rel)) for rel in kept} <= selected
    assert str(Path("browser_profiles")) in skipped
    assert str(Path("profiles/coder/browser_profiles")) in skipped
