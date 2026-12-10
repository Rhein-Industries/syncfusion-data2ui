"""Erfundene Auswertungen. Ersetzt im Beispiel den Assistenten."""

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
# DEMO-2004 hat absichtlich keine Auswertung.


def ago(minutes: float) -> Timestamp:
    return Timestamp.from_datetime(datetime.now(UTC) - timedelta(minutes=minutes))


def view(case_id: str, size: Size | None = None, **content: object) -> CaseView:
    """view("X", briefing=Briefing(...)) ergibt einen Abschnitt je Argument."""
    # Jede Auswertung bekommt neue Kennungen, auch wenn zwei in derselben Sekunde entstehen.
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
        briefing=Briefing(text="Die Prüfung steht seit 12 Minuten aus."),
        next_steps=steps("Offene Einträge prüfen"),
        feedback=Feedback(),
    )


def review_complete() -> CaseView:
    return view(
        REVIEW,
        briefing=Briefing(text="Die Prüfung ist abgeschlossen. Alle Einträge wurden geprüft."),
        next_steps=steps("Ergebnis bestätigen", "Case schliessen"),
        feedback=Feedback(),
    )


def seed(store: CaseStore) -> None:
    store.save(
        view(
            WORK_QUEUE,
            # Diagramm und Tabelle brauchen Platz. Ob der Wunsch gilt, entscheidet die Web-App.
            size=Size(name="gross", width=560, height=720),
            briefing=Briefing(
                text="Die Anzahl offener Einträge steigt seit rund 20 Minuten.\n\n"
                "Die Warteschlange liegt jetzt über dem Zielwert."
            ),
            next_steps=steps(
                "Die ältesten offenen Einträge prüfen",
                "Nach blockierten Einträgen suchen",
                "Weitere Bearbeitung zuweisen",
            ),
            facts=facts(Warteschlange="Warteschlange A", Team="Beispielteam", Priorität="Normal"),
            measurements=Measurements(
                name="Offene Einträge", unit="Einträge", limit=108, points=queue_points(40)
            ),
            tickets=Tickets(
                tickets=[
                    Tickets.Ticket(
                        number="T-1042",
                        subject="Zuständigkeit für Warteschlange prüfen",
                        status=Tickets.Status.CLOSED,
                        opened_at=ago(60 * 24 * 31),
                    ),
                    Tickets.Ticket(
                        number="T-1187",
                        subject="Offene Einträge nachverfolgen",
                        status=Tickets.Status.IN_PROGRESS,
                        opened_at=ago(60 * 24 * 2),
                    ),
                ]
            ),
            history=History(
                entries=[
                    History.Entry(at=ago(18), text="Warteschlange erreicht 100 offene Einträge"),
                    History.Entry(at=ago(12), text="Warteschlange überschreitet den Zielwert"),
                ]
            ),
            feedback=Feedback(),
        )
    )
    store.save(review_pending())
    # Prüft die Regel «nie als HTML»: Alles muss wörtlich erscheinen.
    html = '<b>fett</b> <img src=x onerror="window.ausgefuehrt=1">'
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
    """Neue Messwerte, und einmal eine veraltete Auswertung, die ersetzt wird."""
    for tick in count(1):
        await asyncio.sleep(interval)

        def measure(case: CaseView, minute: int = 40 + tick) -> None:
            for section in case.sections:
                if section.content and isinstance(section.content.value, Measurements):
                    section.content.value.points = queue_points(minute)

        store.update(WORK_QUEUE, measure)
        # Alle 12 Schritte dasselbe Spiel: Der Case ändert sich, dann folgt die neue Auswertung.
        if tick % 12 == 3:
            store.update(REVIEW, lambda case: setattr(case, "outdated", True))
        if tick % 12 == 5:
            store.save(review_complete() if tick % 24 == 5 else review_pending())
