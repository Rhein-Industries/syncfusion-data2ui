"""gRPC-Web-Server als ASGI-App. Ein Proxy wie Envoy ist nicht nötig.

So gestartet spricht er HTTP/1.1. Ein Browser hält dann höchstens sechs Verbindungen offen. Jedes
sichtbare Panel belegt eine, und jede Eingabe braucht kurz eine weitere: Mehr als fünf sichtbare
Panels gehen so nicht. Für den echten Einsatz: HTTP/2 bis zum Browser.

Der Vertrag steht in proto/rhein/data2ui/v1/data2ui.proto. Diese Datei zeigt, wie ein Backend ihn
erfüllt: wer anfragt, was er sehen darf, welche Fehler es gibt und wo die Grenzen liegen.
"""

from __future__ import annotations

import asyncio
import logging
import os
from collections import Counter
from collections.abc import AsyncGenerator, AsyncIterator
from contextlib import suppress

from connectrpc.code import Code
from connectrpc.errors import ConnectError
from connectrpc.request import RequestContext

from rhein.data2ui.v1.data2ui_connect import (
    Data2UiService,
    Data2UiServiceASGIApplication,
)
from rhein.data2ui.v1.data2ui_pb import (
    FeedbackInput,
    StepInput,
    SubmitInputRequest,
    SubmitInputResponse,
    WatchCaseRequest,
    WatchCaseResponse,
)

from .demo import play, seed
from .limit import PerMinute
from .samples import flood, size
from .store import CaseStore, InputRejectedError, InvalidInputError

log = logging.getLogger("uvicorn.error")

MAX_ID = 100
KEEPALIVE_SECONDS = float(os.environ.get("KEEPALIVE_SECONDS", "30"))
INPUTS_PER_MINUTE = int(os.environ.get("INPUTS_PER_MINUTE", "60"))
STREAMS_PER_PERSON = int(os.environ.get("STREAMS_PER_PERSON", "20"))


def current_person(ctx: RequestContext) -> str:
    """Im echten Backend: das Token aus `authorization` prüfen und die Person daraus lesen.

    Fehlt es oder ist es abgelaufen: `ConnectError(Code.UNAUTHENTICATED, ...)`. Die Person steht nie
    in der Anfrage selbst. Ein Stream darf sein Token nicht überleben: Läuft es ab, endet er mit
    demselben Fehler, und die Web-UI verbindet sich mit einem neuen Token.
    """
    return "Demo-Operator"


def may_see(person: str, case_id: str) -> bool:
    """Im echten Backend: die Berechtigung dieser Person für diesen Case."""
    return True


class Data2UiBackend(Data2UiService):
    def __init__(self, store: CaseStore) -> None:
        self._store = store
        self._inputs = PerMinute(INPUTS_PER_MINUTE)
        self._streams: Counter[str] = Counter()

    def _admit(self, ctx: RequestContext, *ids: str) -> str:
        """Wer fragt an, und darf er? Gilt für das Lesen genauso wie für das Schreiben."""
        person = current_person(ctx)
        case_id = ids[0]
        if not all(0 < len(value) <= MAX_ID for value in ids):
            raise ConnectError(Code.INVALID_ARGUMENT, "Eine Kennung fehlt oder ist zu lang")
        if not may_see(person, case_id):
            raise ConnectError(Code.PERMISSION_DENIED, "Kein Zugriff auf diesen Case")
        return person

    async def watch_case(
        self, request: WatchCaseRequest, ctx: RequestContext
    ) -> AsyncIterator[WatchCaseResponse]:
        person = self._admit(ctx, request.case_id)
        if self._streams[person] >= STREAMS_PER_PERSON:
            raise ConnectError(Code.RESOURCE_EXHAUSTED, "Zu viele offene Cases")
        self._streams[person] += 1
        try:
            # Ohne Änderung kommt `None`: Daraus wird die leere Nachricht, das Lebenszeichen.
            async for view in self._store.watch(request.case_id, person, KEEPALIVE_SECONDS):
                yield WatchCaseResponse(view=view)
        finally:
            self._streams[person] -= 1
            if not self._streams[person]:
                del self._streams[person]

    async def submit_input(
        self, request: SubmitInputRequest, ctx: RequestContext
    ) -> SubmitInputResponse:
        case_id, section_id = request.case_id, request.section_id
        person = self._admit(ctx, case_id, section_id)
        if not self._inputs.take(person):
            raise ConnectError(Code.RESOURCE_EXHAUSTED, "Zu viele Eingaben")
        try:
            match request.input.value if request.input else None:
                case StepInput(step_id=step_id, done=done) if 0 < len(step_id) <= MAX_ID:
                    self._store.set_step(case_id, section_id, step_id, done, person)
                case FeedbackInput(stars=stars, comment=comment):
                    self._store.set_feedback(case_id, section_id, stars, comment, person)
                case _:
                    raise ConnectError(Code.INVALID_ARGUMENT, "Unbekannte oder ungültige Eingabe")
        except InvalidInputError as error:
            raise ConnectError(Code.INVALID_ARGUMENT, str(error)) from None
        except InputRejectedError as error:
            raise ConnectError(Code.FAILED_PRECONDITION, str(error)) from None
        log.info("Eingabe von %s zu %s: %s", person, case_id, request.input.field)
        return SubmitInputResponse()


async def lifespan() -> AsyncGenerator[Data2UiService]:
    """Startet die erfundenen Auswertungen mit dem Server und beendet sie mit ihm."""
    store = CaseStore()
    seed(store)
    interval = float(os.environ.get("DEMO_INTERVAL", "5"))
    tasks = [
        asyncio.create_task(run)
        for run in (play(store, interval), size.run(store), flood.run(store))
    ]
    try:
        yield Data2UiBackend(store)
    finally:
        for task in tasks:
            task.cancel()
            with suppress(asyncio.CancelledError):
                await task


app = Data2UiServiceASGIApplication(lifespan())
