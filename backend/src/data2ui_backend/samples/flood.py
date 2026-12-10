"""A backend that overdoes it: 100 states per second and lists that are far too long."""

import asyncio
from itertools import count

from protobuf import Oneof

from rhein.data2ui.v1.data2ui_pb import Briefing, CaseView, Facts, Section

from ..store import CaseStore

FACTS = Facts(facts=[Facts.Fact(label=f"Fact {n}", value="…") for n in range(1, 2001)])


async def run(store: CaseStore) -> None:
    for number in count(1):
        briefing = Briefing(text=f"State {number}")
        store.save(
            CaseView(
                case_id="DEMO-FLOOD",
                sections=[
                    Section(id="briefing", content=Oneof("briefing", briefing)),
                    Section(id="facts", content=Oneof("facts", FACTS)),
                ],
            )
        )
        await asyncio.sleep(0.01)
