"""Checks what the contract promises: the sign-in, the errors, the limits and the heartbeat."""

import asyncio
from base64 import b64decode
from types import SimpleNamespace

import pytest
from connectrpc.code import Code
from connectrpc.errors import ConnectError
from protobuf import Oneof
from protobuf.wkt import Any

from data2ui_backend import server
from data2ui_backend.auth import current_person
from data2ui_backend.demo import steps, view
from data2ui_backend.grpc_web_text import with_grpc_web_text
from data2ui_backend.server import Data2UiBackend
from data2ui_backend.store import CaseStore
from rhein.data2ui.v1.data2ui_connect import Data2UiServiceASGIApplication
from rhein.data2ui.v1.data2ui_pb import (
    Feedback,
    FeedbackInput,
    NextSteps,
    StepInput,
    SubmitInputRequest,
    WatchCaseRequest,
)


@pytest.fixture
def backend(monkeypatch) -> Data2UiBackend:
    monkeypatch.setattr(server, "current_person", lambda ctx: ctx or "Ana")
    store = CaseStore()
    store.save(view("A", next_steps=steps("one"), feedback=Feedback()))
    return Data2UiBackend(store)


def section_id(backend: Data2UiBackend, kind: type) -> str:
    sections = backend._store.get("A", "Ana").sections
    return next(s.id for s in sections if isinstance(s.content.value, kind))


def submit(backend, section: str, case_id: str = "A", person: str = "Ana", **value):
    kind, message = next(iter(value.items()))
    request = SubmitInputRequest(case_id=case_id, section_id=section, input=Oneof(kind, message))
    return asyncio.run(backend.submit_input(request, person))


def code_of(call) -> Code:
    with pytest.raises(ConnectError) as raised:
        call()
    return raised.value.code


def context(**headers: str) -> SimpleNamespace:
    """Stands in for the request context. `current_person` reads only the headers from it."""
    return SimpleNamespace(request_headers=headers)


@pytest.mark.parametrize("scheme", ["Bearer", "bearer"])
def test_known_token_gives_the_person(scheme):
    assert current_person(context(authorization=f"{scheme} demo-token-ana")) == "Ana"


@pytest.mark.parametrize(
    "headers",
    [
        {},
        {"authorization": "Basic demo-token"},
        {"authorization": "Bearer unknown"},
    ],
    ids=["missing header", "another scheme", "unknown token"],
)
def test_without_a_known_token_nobody_is_signed_in(headers):
    assert code_of(lambda: current_person(context(**headers))) == Code.UNAUTHENTICATED


@pytest.mark.parametrize(
    "app_context",
    [
        None,
        Any(type_url="type.googleapis.com/example.Context", value=b"untrusted application data"),
    ],
)
def test_guest_has_no_permission(app_context):
    # Without the fixture, so with the real `current_person` and the real `may_see`.
    guest = context(authorization="Bearer demo-token-guest")

    async def watch():
        request = WatchCaseRequest(case_id="A", context=app_context)
        stream = Data2UiBackend(CaseStore()).watch_case(request, guest)
        await anext(stream)

    assert code_of(lambda: asyncio.run(watch())) == Code.PERMISSION_DENIED


def test_malformed_grpc_web_text_returns_invalid_argument(backend):
    async def call():
        request = iter(
            [
                {"type": "http.request", "body": b"***", "more_body": True},
                {"type": "http.request", "body": b"!", "more_body": False},
            ]
        )
        response = []

        async def receive():
            return next(request, {"type": "http.disconnect"})

        async def send(message):
            response.append(message)

        app = with_grpc_web_text(Data2UiServiceASGIApplication(backend))
        await app(
            {
                "type": "http",
                "path": "/rhein.data2ui.v1.Data2UiService/WatchCase",
                "method": "POST",
                "headers": [(b"content-type", b"application/grpc-web-text")],
            },
            receive,
            send,
        )
        return response

    headers, body = asyncio.run(call())
    assert (b"content-type", b"application/grpc-web-text") in headers["headers"]
    assert b"grpc-status: 3\r\n" in b64decode(body["body"])


def test_first_answer_comes_at_once_and_an_unknown_case_is_empty(backend):
    async def first(case_id: str):
        stream = backend.watch_case(WatchCaseRequest(case_id=case_id), "Ana")
        response = await anext(stream)
        await stream.aclose()
        return response.view

    assert len(asyncio.run(first("A")).sections) == 2
    assert asyncio.run(first("new")).sections == []
    assert backend._streams == {}


def test_quiet_stream_sends_a_message_without_view(backend, monkeypatch):
    monkeypatch.setattr(server, "KEEPALIVE_SECONDS", 0.01)

    async def second():
        stream = backend.watch_case(WatchCaseRequest(case_id="A"), "Ana")
        await anext(stream)
        response = await anext(stream)
        await stream.aclose()
        return response.view

    assert asyncio.run(second()) is None


@pytest.mark.parametrize("case_id", ["", "x" * 101])
def test_invalid_case_id(backend, case_id):
    async def watch():
        await anext(backend.watch_case(WatchCaseRequest(case_id=case_id), "Ana"))

    assert code_of(lambda: asyncio.run(watch())) == Code.INVALID_ARGUMENT
    assert (
        code_of(lambda: submit(backend, "s", case_id=case_id, step=StepInput(step_id="s1")))
        == Code.INVALID_ARGUMENT
    )


def test_no_permission_applies_to_reading_and_writing(backend, monkeypatch):
    monkeypatch.setattr(server, "may_see", lambda person, case_id: person != "Ben")

    async def watch():
        await anext(backend.watch_case(WatchCaseRequest(case_id="A"), "Ben"))

    assert code_of(lambda: asyncio.run(watch())) == Code.PERMISSION_DENIED
    step = StepInput(step_id="s1", done=True)
    assert (
        code_of(lambda: submit(backend, section_id(backend, NextSteps), person="Ben", step=step))
        == Code.PERMISSION_DENIED
    )


def test_too_many_open_cases(backend, monkeypatch):
    monkeypatch.setattr(server, "STREAMS_PER_PERSON", 1)

    async def scenario():
        first = backend.watch_case(WatchCaseRequest(case_id="A"), "Ana")
        await anext(first)
        try:
            await anext(backend.watch_case(WatchCaseRequest(case_id="A"), "Ana"))
        finally:
            await first.aclose()

    assert code_of(lambda: asyncio.run(scenario())) == Code.RESOURCE_EXHAUSTED


def test_input_errors_match_the_contract(backend):
    steps_id, feedback_id = (
        section_id(backend, NextSteps),
        section_id(backend, Feedback),
    )
    submit(backend, steps_id, step=StepInput(step_id="s1", done=True))
    assert (
        code_of(lambda: submit(backend, feedback_id, feedback=FeedbackInput(stars=6)))
        == Code.INVALID_ARGUMENT
    )
    assert (
        code_of(lambda: submit(backend, steps_id, step=StepInput(step_id="", done=True)))
        == Code.INVALID_ARGUMENT
    )
    assert (
        code_of(lambda: submit(backend, steps_id, step=StepInput(step_id="s9", done=True)))
        == Code.FAILED_PRECONDITION
    )
    assert (
        code_of(lambda: submit(backend, "old", step=StepInput(step_id="s1", done=True)))
        == Code.FAILED_PRECONDITION
    )

    request = SubmitInputRequest(case_id="A", section_id=steps_id)
    assert (
        code_of(lambda: asyncio.run(backend.submit_input(request, "Ana"))) == Code.INVALID_ARGUMENT
    )


def test_too_many_inputs(backend, monkeypatch):
    backend._inputs = server.PerMinute(2)
    step = StepInput(step_id="s1", done=True)
    for _ in range(2):
        submit(backend, section_id(backend, NextSteps), step=step)
    assert (
        code_of(lambda: submit(backend, section_id(backend, NextSteps), step=step))
        == Code.RESOURCE_EXHAUSTED
    )
    # The limit applies per person.
    submit(backend, section_id(backend, NextSteps), person="Ben", step=step)
