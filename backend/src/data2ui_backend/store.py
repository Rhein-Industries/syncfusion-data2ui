"""Was der Assistent zu jedem Case zeigt, im Arbeitsspeicher.

Die Nachrichten kommen aus `protobuf-py` (Import `protobuf`), nicht aus dem Paket `protobuf` von
Google.
"""

from __future__ import annotations

import asyncio
from collections.abc import AsyncIterator, Callable
from copy import copy, deepcopy

from protobuf import Oneof
from protobuf.wkt import Timestamp

from rhein.data2ui.v1.data2ui_pb import CaseView, Feedback, NextSteps, Section

MAX_COMMENT = 500


class InputRejectedError(Exception):
    """Die Eingabe passt nicht zum aktuellen Stand. Der Text nennt den Grund."""


class InvalidInputError(InputRejectedError):
    """Die Eingabe wäre bei keinem Stand gültig."""


class CaseStore:
    """Nur für einen Prozess, und nur aus der Event-Loop des Servers aufzurufen.

    Aus einem anderen Thread: `loop.call_soon_threadsafe(store.save, view)`. Mit mehreren Prozessen
    braucht es einen gemeinsamen Speicher, der Änderungen an alle weitermeldet.
    """

    def __init__(self) -> None:
        self._views: dict[str, CaseView] = {}
        # Bewertungen gehören der Person: je Case, Abschnitt und Person eine. Der Case gehört dazu,
        # weil eine Kennung nur innerhalb ihres Case eindeutig ist.
        self._feedback: dict[tuple[str, str, str], Feedback] = {}
        self._changed: dict[str, asyncio.Event] = {}
        self._watchers: dict[str, int] = {}

    def get(self, case_id: str, person: str) -> CaseView:
        """Der Stand für diese Person. Ein Case ohne Auswertung hat eine leere Ansicht."""
        shared = self._views.get(case_id) or CaseView(case_id=case_id)
        own = [
            (i, self._feedback.get((case_id, s.id, person))) for i, s in enumerate(shared.sections)
        ]
        # Nur über einen Abschnitt, der noch eine Bewertung ist: Eine neue Auswertung darf dieselbe
        # Kennung für etwas anderes verwenden.
        own = [
            (i, feedback)
            for i, feedback in own
            if feedback and isinstance(shared.sections[i].content.value, Feedback)
        ]
        if not own:
            return shared
        # Gespeicherte Ansichten werden nie verändert. Die eigene Bewertung kommt in eine Kopie.
        view = copy(shared)
        view.sections = list(shared.sections)
        for i, feedback in own:
            view.sections[i] = Section(
                id=shared.sections[i].id, content=Oneof("feedback", feedback)
            )
        return view

    def save(self, view: CaseView) -> None:
        """Ersetzt den Stand eines Case.

        Hier schliesst im echten Backend an, was die Auswertungen des Assistenten empfängt.
        """
        ids = {section.id for section in view.sections}
        old = self._views.get(view.case_id)
        for section in old.sections if old else []:
            if section.id not in ids:
                self._forget_feedback(view.case_id, section.id)
        self._views[view.case_id] = view
        self._wake(view.case_id)

    def update(self, case_id: str, change: Callable[[CaseView], None]) -> None:
        view = deepcopy(self._views.get(case_id) or CaseView(case_id=case_id))
        change(view)
        self.save(view)

    async def watch(
        self, case_id: str, person: str, keepalive: float
    ) -> AsyncIterator[CaseView | None]:
        """Aktueller Stand, dann jeder neue. Wer langsam liest, überspringt Zwischenstände.

        Ändert sich `keepalive` Sekunden lang nichts, kommt `None`: das Lebenszeichen.
        """
        self._watchers[case_id] = self._watchers.get(case_id, 0) + 1
        try:
            while True:
                changed = self._changed.setdefault(case_id, asyncio.Event())
                yield self.get(case_id, person)
                while not changed.is_set():
                    try:
                        await asyncio.wait_for(changed.wait(), keepalive)
                    except TimeoutError:
                        yield None
        finally:
            self._watchers[case_id] -= 1
            if not self._watchers[case_id]:
                # Ohne Zuschauer bleibt nichts zurück, auch nicht für Case-IDs, die es nie gab.
                del self._watchers[case_id]
                self._changed.pop(case_id, None)

    def set_step(
        self, case_id: str, section_id: str, step_id: str, done: bool, person: str
    ) -> None:
        def change(view: CaseView) -> None:
            steps = _content(view, section_id, NextSteps).steps
            step = next((s for s in steps if s.id == step_id), None)
            if step is None:
                raise InputRejectedError("Diesen Schritt gibt es nicht mehr")
            if step.done == done:
                # Dieselbe Eingabe nochmals: Wer es zuerst erledigt hat, bleibt stehen.
                return
            step.done = done
            step.done_by = person if done else ""
            step.done_at = Timestamp.now() if done else None

        self.update(case_id, change)

    def set_feedback(
        self, case_id: str, section_id: str, stars: int, comment: str, person: str
    ) -> None:
        if not 1 <= stars <= 5:
            raise InvalidInputError("Die Bewertung muss zwischen 1 und 5 liegen")
        if len(comment) > MAX_COMMENT:
            raise InvalidInputError(f"Der Kommentar hat mehr als {MAX_COMMENT} Zeichen")
        _content(self._views.get(case_id) or CaseView(case_id=case_id), section_id, Feedback)
        self._feedback[(case_id, section_id, person)] = Feedback(
            stars=stars, comment=comment.strip()
        )
        self._wake(case_id)

    def _wake(self, case_id: str) -> None:
        if event := self._changed.pop(case_id, None):
            event.set()

    def _forget_feedback(self, case_id: str, section_id: str) -> None:
        for key in [key for key in self._feedback if key[:2] == (case_id, section_id)]:
            del self._feedback[key]


def _content[T](view: CaseView, section_id: str, kind: type[T]) -> T:
    section: Section | None = next((s for s in view.sections if s.id == section_id), None)
    if section is None or section.content is None or not isinstance(section.content.value, kind):
        raise InputRejectedError("Die Auswertung ist inzwischen neuer")
    return section.content.value
