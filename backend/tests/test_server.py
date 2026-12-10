"""Prüft, was der Vertrag verspricht: die Fehler, die Grenzen und das Lebenszeichen."""

import asyncio

import pytest
from connectrpc.code import Code
from connectrpc.errors import ConnectError
from protobuf import Oneof

from data2ui_backend import server
from data2ui_backend.demo import steps, view
from data2ui_backend.server import Data2UiBackend
from data2ui_backend.store import CaseStore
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
    store.save(view("A", next_steps=steps("eins"), feedback=Feedback()))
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


def test_first_answer_comes_at_once_and_an_unknown_case_is_empty(backend):
    async def first(case_id: str):
        stream = backend.watch_case(WatchCaseRequest(case_id=case_id), "Ana")
        response = await anext(stream)
        await stream.aclose()
        return response.view

    assert len(asyncio.run(first("A")).sections) == 2
    assert asyncio.run(first("neu")).sections == []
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
        code_of(lambda: submit(backend, "alt", step=StepInput(step_id="s1", done=True)))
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
    # Die Grenze gilt je Person.
    submit(backend, section_id(backend, NextSteps), person="Ben", step=step)
