"""Entry point for the container: the backend from server.py plus the built demo from WEB_ROOT."""

import os
from pathlib import Path

from .server import app as api
from .web import with_web_app

app = with_web_app(api, Path(os.environ["WEB_ROOT"]), "/rhein.data2ui.v1.")
