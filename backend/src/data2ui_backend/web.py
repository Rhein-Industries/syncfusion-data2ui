"""Serves the built web app alongside gRPC-Web. Only for the demo in the container."""

from __future__ import annotations

import mimetypes
import re
from collections.abc import Awaitable, Callable, MutableMapping
from pathlib import Path
from typing import Any

Scope = MutableMapping[str, Any]
Receive = Callable[[], Awaitable[MutableMapping[str, Any]]]
Send = Callable[[MutableMapping[str, Any]], Awaitable[None]]
App = Callable[[Scope, Receive, Send], Awaitable[None]]

CHUNK = 64 * 1024
# Files from the build have a hash in their name. Only these may stay in the browser cache.
HASHED = re.compile(r"-[A-Za-z0-9_]{8}\.(js|css)$")
# Source files that the demo shows.
TEXT = {".md", ".proto", ".py", ".ts"}


def with_web_app(api: App, root: Path, api_prefix: str) -> App:
    """Requests under `api_prefix` go to `api`, all others to the files in `root`."""
    root = root.resolve()

    async def app(scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http" or scope["path"].startswith(api_prefix):
            await api(scope, receive, send)
        elif scope["method"] not in ("GET", "HEAD"):
            await _send_status(send, 405)
        elif file := find(root, scope["path"]):
            await _send_file(send, file, scope["method"])
        else:
            await _send_status(send, 404)

    return app


def find(root: Path, path: str) -> Path | None:
    """The requested file, or index.html for web app pages: only the browser knows the routes."""
    file = (root / path.lstrip("/")).resolve()
    # Without this check, ".." would lead out of the folder.
    if file.is_relative_to(root) and file.is_file():
        return file
    # A suffix means: the path asks for a file, and that file does not exist.
    return None if Path(path).suffix else root / "index.html"


async def _send_file(send: Send, file: Path, method: str) -> None:
    kind = "text/plain" if file.suffix in TEXT else mimetypes.guess_type(file.name)[0]
    kind = kind or "application/octet-stream"
    if kind.startswith("text/") or kind in (
        "application/javascript",
        "application/json",
    ):
        kind += "; charset=utf-8"
    cache = "public, max-age=31536000, immutable" if HASHED.search(file.name) else "no-cache"
    headers = [
        (b"content-type", kind.encode()),
        (b"content-length", str(file.stat().st_size).encode()),
        (b"cache-control", cache.encode()),
        (b"x-content-type-options", b"nosniff"),
    ]
    await send({"type": "http.response.start", "status": 200, "headers": headers})
    if method == "HEAD":
        await send({"type": "http.response.body", "body": b""})
        return
    with file.open("rb") as content:
        while chunk := content.read(CHUNK):
            await send({"type": "http.response.body", "body": chunk, "more_body": True})
    await send({"type": "http.response.body", "body": b""})


async def _send_status(send: Send, status: int) -> None:
    await send(
        {
            "type": "http.response.start",
            "status": status,
            "headers": [(b"content-length", b"0")],
        }
    )
    await send({"type": "http.response.body", "body": b""})
