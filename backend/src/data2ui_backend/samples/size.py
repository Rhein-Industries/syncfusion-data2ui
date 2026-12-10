"""The assistant alternately requests a large and a small display."""

import asyncio
from itertools import cycle

from protobuf import Oneof

from rhein.data2ui.v1.data2ui_pb import Briefing, CaseView, Section, Size

from ..store import CaseStore

# The web app uses the name if it allows named sizes, and the pixels if the size is free.
SIZES = [
    Size(name="large", width=560, height=420),
    Size(name="small", width=320, height=240),
]


async def run(store: CaseStore) -> None:
    for size in cycle(SIZES):
        text = f'The assistant is asking for the size "{size.name}".'
        briefing = Section(id="briefing", content=Oneof("briefing", Briefing(text=text)))
        store.save(CaseView(case_id="DEMO-SIZE", size=size, sections=[briefing]))
        await asyncio.sleep(12)
