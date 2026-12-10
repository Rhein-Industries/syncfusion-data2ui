"""Der Assistent wünscht sich abwechselnd eine grosse und eine kleine Anzeige."""

import asyncio
from itertools import cycle

from protobuf import Oneof

from rhein.data2ui.v1.data2ui_pb import Briefing, CaseView, Section, Size

from ..store import CaseStore

# Die Web-App nimmt den Namen, wenn sie feste Grössen erlaubt, und die Pixel, wenn die Grösse
# frei ist.
SIZES = [
    Size(name="gross", width=560, height=420),
    Size(name="klein", width=320, height=240),
]


async def run(store: CaseStore) -> None:
    for size in cycle(SIZES):
        text = f"Der Assistent wünscht sich gerade die Grösse «{size.name}»."
        briefing = Section(id="briefing", content=Oneof("briefing", Briefing(text=text)))
        store.save(CaseView(case_id="DEMO-GROESSE", size=size, sections=[briefing]))
        await asyncio.sleep(12)
