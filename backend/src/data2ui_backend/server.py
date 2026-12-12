"""gRPC-Web server as an ASGI app. A proxy such as Envoy is not needed.

The way it is started here, it speaks HTTP/1.1. A browser then keeps at most six connections open.
Every visible panel takes up one, and every input briefly needs another: more than five visible
panels do not work this way. For real use: HTTP/2 all the way to the browser.

The contract is in proto/rhein/data2ui/v1/data2ui.proto. This file shows how a backend fulfills it:
who is asking, what they may see, which errors there are and where the limits are.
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
    ControlInput,
    FeedbackInput,
    StepInput,
    SubmitInputRequest,
    SubmitInputResponse,
    WatchCaseRequest,
    WatchCaseResponse,
)

from .auth import current_person
from .demo import play, seed
from .grpc_web_text import with_grpc_web_text
from .limit import PerMinute
from .samples import context, controls, flood, sidebar, size
from .store import CaseStore, InputRejectedError, InvalidInputError

log = logging.getLogger("uvicorn.error")

MAX_ID = 100
KEEPALIVE_SECONDS = float(os.environ.get("KEEPALIVE_SECONDS", "30"))
INPUTS_PER_MINUTE = int(os.environ.get("INPUTS_PER_MINUTE", "60"))
STREAMS_PER_PERSON = int(os.environ.get("STREAMS_PER_PERSON", "20"))


def may_see(person: str, case_id: str) -> bool:
    """In a real backend: the permission of this person for this case."""
    return person != "Guest"


class Data2UiBackend(Data2UiService):
    def __init__(self, store: CaseStore) -> None:
        self._store = store
        self._reviews = context.part_stores()
        self._inputs = PerMinute(INPUTS_PER_MINUTE)
        self._streams: Counter[str] = Counter()

    def _admit(self, ctx: RequestContext, *ids: str) -> str:
        """Who is asking, and may they? Applies to reading as well as to writing."""
        person = current_person(ctx)
        case_id = ids[0]
        if not all(0 < len(value) <= MAX_ID for value in ids):
            raise ConnectError(Code.INVALID_ARGUMENT, "An ID is missing or too long")
        if not may_see(person, case_id):
            raise ConnectError(Code.PERMISSION_DENIED, "No permission to see this case")
        return person

    async def watch_case(
        self, request: WatchCaseRequest, ctx: RequestContext
    ) -> AsyncIterator[WatchCaseResponse]:
        person = self._admit(ctx, request.case_id)
        review = context.decode(request.case_id, request.context)
        store = self._reviews[review.selected_item_id] if review else self._store
        if self._streams[person] >= STREAMS_PER_PERSON:
            raise ConnectError(Code.RESOURCE_EXHAUSTED, "Too many open cases")
        self._streams[person] += 1
        try:
            # Without a change, `None` comes: it becomes the empty message, the heartbeat.
            async for view in store.watch(request.case_id, person, KEEPALIVE_SECONDS):
                if view is not None and review is not None:
                    view = context.with_receipt(view, review)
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
        review = context.decode(case_id, request.context)
        store = self._reviews[review.selected_item_id] if review else self._store
        if not self._inputs.take(person):
            raise ConnectError(Code.RESOURCE_EXHAUSTED, "Too many inputs")
        try:
            match request.input.value if request.input else None:
                case StepInput(step_id=step_id, done=done) if 0 < len(step_id) <= MAX_ID:
                    store.set_step(case_id, section_id, step_id, done, person)
                case FeedbackInput(stars=stars, comment=comment):
                    store.set_feedback(case_id, section_id, stars, comment, person)
                case ControlInput() as edit:
                    store.set_control(case_id, section_id, edit)
                case _:
                    raise ConnectError(Code.INVALID_ARGUMENT, "Unknown or invalid input")
        except InvalidInputError as error:
            raise ConnectError(Code.INVALID_ARGUMENT, str(error)) from None
        except InputRejectedError as error:
            raise ConnectError(Code.FAILED_PRECONDITION, str(error)) from None
        log.info("Input from %s for %s: %s", person, case_id, request.input.field)
        if review is not None:
            ctx.response_trailers[context.RECEIPT_TRAILER] = context.receipt(review)
        return SubmitInputResponse()


async def lifespan() -> AsyncGenerator[Data2UiService]:
    """Starts the invented assessments with the server and ends them with it."""
    store = CaseStore()
    seed(store)
    controls.seed(store)
    sidebar.seed(store)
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


app = with_grpc_web_text(Data2UiServiceASGIApplication(lifespan()))
