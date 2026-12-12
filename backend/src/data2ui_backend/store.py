"""What the assistant shows for each case, kept in memory.

The messages come from `protobuf-py` (imported as `protobuf`), not from the `protobuf` package from
Google.
"""

from __future__ import annotations

import asyncio
from collections.abc import AsyncIterator, Callable
from copy import copy, deepcopy

from protobuf import Oneof
from protobuf.wkt import Timestamp

from rhein.data2ui.v1.data2ui_pb import (
    CaseView,
    Control,
    ControlInput,
    Feedback,
    NextSteps,
    Section,
)

from .control_validation import valid_edit

MAX_COMMENT = 500


class InputRejectedError(Exception):
    """The input does not fit the current state. The message gives the reason."""


class InvalidInputError(InputRejectedError):
    """The input would not be valid for any state."""


class CaseStore:
    """For one process only, and only to be called from the event loop of the server.

    From another thread: `loop.call_soon_threadsafe(store.save, view)`. Several processes need a
    shared store that reports changes to all of them.
    """

    def __init__(self) -> None:
        self._views: dict[str, CaseView] = {}
        # Ratings belong to the person: one per case, section and person. The case is part of the
        # key because an ID is unique only within its case.
        self._feedback: dict[tuple[str, str, str], Feedback] = {}
        self._changed: dict[str, asyncio.Event] = {}
        self._watchers: dict[str, int] = {}

    def get(self, case_id: str, person: str) -> CaseView:
        """The state for this person. A case without an assessment has an empty view."""
        shared = self._views.get(case_id) or CaseView(case_id=case_id)
        own = [
            (i, self._feedback.get((case_id, s.id, person))) for i, s in enumerate(shared.sections)
        ]
        # Only replace a section that is still a rating: a new assessment may use the same ID for
        # something else.
        own = [
            (i, feedback)
            for i, feedback in own
            if feedback and isinstance(shared.sections[i].content.value, Feedback)
        ]
        if not own:
            return shared
        # Saved views are never changed. The person's own rating goes into a copy.
        view = copy(shared)
        view.sections = list(shared.sections)
        for i, feedback in own:
            view.sections[i] = Section(
                id=shared.sections[i].id, content=Oneof("feedback", feedback)
            )
        return view

    def save(self, view: CaseView) -> None:
        """Replaces the state of a case.

        In a real backend, whatever receives the assistant's assessments connects here.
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
        """The current state, then every new one. A slow reader skips intermediate states.

        If nothing changes for `keepalive` seconds, it yields `None`: the heartbeat.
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
                # Without watchers nothing stays behind, not even for case IDs that never existed.
                del self._watchers[case_id]
                self._changed.pop(case_id, None)

    def set_step(
        self, case_id: str, section_id: str, step_id: str, done: bool, person: str
    ) -> None:
        def change(view: CaseView) -> None:
            steps = _content(view, section_id, NextSteps).steps
            step = next((s for s in steps if s.id == step_id), None)
            if step is None:
                raise InputRejectedError("This step no longer exists")
            if step.done == done:
                # The same input again: whoever completed the step first stays recorded.
                return
            step.done = done
            step.done_by = person if done else ""
            step.done_at = Timestamp.now() if done else None

        self.update(case_id, change)

    def set_control(self, case_id: str, section_id: str, edit: ControlInput) -> None:
        def change(view: CaseView) -> None:
            field = _content(view, section_id, Control)
            if field.component != edit.component:
                raise InputRejectedError("The requested component has changed")
            if not edit.has_field("data") or not valid_edit(field, edit.data):
                raise InvalidInputError("Invalid value for this control")
            field.data = deepcopy(edit.data)

        self.update(case_id, change)

    def set_feedback(
        self, case_id: str, section_id: str, stars: int, comment: str, person: str
    ) -> None:
        if not 1 <= stars <= 5:
            raise InvalidInputError("The rating must be between 1 and 5")
        if len(comment) > MAX_COMMENT:
            raise InvalidInputError(f"The comment has more than {MAX_COMMENT} characters")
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
        raise InputRejectedError("There is a newer assessment by now")
    return section.content.value
