"""Invented assessments. They replace the assistant in this example."""

from __future__ import annotations

import asyncio
import math
from datetime import UTC, datetime, timedelta
from itertools import count

from protobuf import Oneof
from protobuf.wkt import Timestamp

from rhein.data2ui.v1.data2ui_pb import (
    Briefing,
    CaseView,
    Facts,
    Feedback,
    History,
    Measurements,
    NextSteps,
    Section,
    Size,
    Tickets,
)

from .store import CaseStore

_versions = count(1)

WORK_QUEUE = "DEMO-2001"
REVIEW = "DEMO-2002"
MARKUP = "DEMO-2003"
# DEMO-2004 has no assessment on purpose.


def ago(minutes: float) -> Timestamp:
    return Timestamp.from_datetime(datetime.now(UTC) - timedelta(minutes=minutes))


def view(case_id: str, size: Size | None = None, **content: object) -> CaseView:
    """view("X", briefing=Briefing(...)) gives one section per argument."""
    # Every assessment gets new IDs, even if two are made within the same second.
    version = next(_versions)
    return CaseView(
        case_id=case_id,
        assessed_at=Timestamp.now(),
        size=size,
        sections=[
            Section(id=f"{kind}-{version}", content=Oneof(kind, value))
            for kind, value in content.items()
        ],
    )


def steps(*texts: str) -> NextSteps:
    return NextSteps(
        steps=[NextSteps.Step(id=f"s{n}", text=text) for n, text in enumerate(texts, start=1)]
    )


def facts(**values: str) -> Facts:
    return Facts(facts=[Facts.Fact(label=label, value=value) for label, value in values.items()])


def pending_items(minute: int) -> int:
    return round(88 + 32 / (1 + math.exp(-(minute - 25) / 6)) + math.sin(minute))


def queue_points(until: int) -> list[Measurements.Point]:
    shown = range(max(0, until - 40), until + 1)
    return [Measurements.Point(at=ago(until - m), value=pending_items(m)) for m in shown]


def review_pending() -> CaseView:
    return view(
        REVIEW,
        briefing=Briefing(text="The review has been pending for 12 minutes."),
        next_steps=steps("Check the items awaiting review"),
        feedback=Feedback(),
    )


def review_complete() -> CaseView:
    return view(
        REVIEW,
        briefing=Briefing(text="The review is complete. All items have been checked."),
        next_steps=steps("Confirm the review outcome", "Close the case"),
        feedback=Feedback(),
    )


def seed(store: CaseStore) -> None:
    store.save(
        view(
            WORK_QUEUE,
            # The chart and the table need space. Whether the size request is granted is up to the
            # web app.
            size=Size(name="large", width=560, height=720),
            briefing=Briefing(
                text="The number of pending items has been rising for about 20 minutes.\n\n"
                "The work queue is now above its target."
            ),
            next_steps=steps(
                "Review the oldest pending items",
                "Check whether any items are blocked",
                "Assign a follow-up",
            ),
            facts=facts(Queue="Example queue A", Owner="Example team", Priority="Normal"),
            measurements=Measurements(
                name="Pending items", unit="items", limit=108, points=queue_points(40)
            ),
            tickets=Tickets(
                tickets=[
                    Tickets.Ticket(
                        number="T-1042",
                        subject="Review queue assignment",
                        status=Tickets.Status.CLOSED,
                        opened_at=ago(60 * 24 * 31),
                    ),
                    Tickets.Ticket(
                        number="T-1187",
                        subject="Follow up on pending items",
                        status=Tickets.Status.IN_PROGRESS,
                        opened_at=ago(60 * 24 * 2),
                    ),
                ]
            ),
            history=History(
                entries=[
                    History.Entry(at=ago(18), text="Queue reaches 100 pending items"),
                    History.Entry(at=ago(12), text="Queue exceeds its target"),
                ]
            ),
            feedback=Feedback(),
        )
    )
    store.save(review_pending())
    # Tests the rule "never as HTML": everything must appear literally.
    html = '<b>bold</b> <img src=x onerror="window.executed=1">'
    store.save(
        view(
            MARKUP,
            briefing=Briefing(text=html),
            next_steps=steps(html),
            facts=Facts(facts=[Facts.Fact(label=html, value=html)]),
            tickets=Tickets(tickets=[Tickets.Ticket(number=html, subject=html)]),
            history=History(entries=[History.Entry(at=ago(1), text=html)]),
            measurements=Measurements(
                name=html,
                unit=html,
                points=[Measurements.Point(at=ago(m), value=m) for m in (2, 1)],
            ),
        )
    )


async def play(store: CaseStore, interval: float) -> None:
    """New measurements all the time, and now and then an outdated assessment that gets replaced."""
    for tick in count(1):
        await asyncio.sleep(interval)

        def measure(case: CaseView, minute: int = 40 + tick) -> None:
            for section in case.sections:
                if section.content and isinstance(section.content.value, Measurements):
                    section.content.value.points = queue_points(minute)

        store.update(WORK_QUEUE, measure)
        # The same thing every 12 ticks: the case changes, then the new assessment follows.
        if tick % 12 == 3:
            store.update(REVIEW, lambda case: setattr(case, "outdated", True))
        if tick % 12 == 5:
            store.save(review_complete() if tick % 24 == 5 else review_pending())
