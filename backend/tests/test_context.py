"""Both RPCs use the same application schema. Plain panels still use the original store."""

import asyncio
from base64 import b64decode
from contextlib import aclosing
from types import SimpleNamespace

import pytest
from connectrpc.code import Code
from connectrpc.errors import ConnectError
from protobuf import Oneof
from protobuf.wkt import Any

from data2ui_backend.demo import WORK_QUEUE, seed
from data2ui_backend.samples.context import CONTEXT_TYPE, RECEIPT_TRAILER
from data2ui_backend.server import Data2UiBackend
from data2ui_backend.store import CaseStore
from example.review.v1.review_context_pb import ReviewContext
from rhein.data2ui.v1.data2ui_pb import NextSteps, StepInput, SubmitInputRequest, WatchCaseRequest


@pytest.fixture
def backend():
    store = CaseStore()
    seed(store)
    return Data2UiBackend(store)


def caller(token="demo-token-ana"):
    return SimpleNamespace(
        request_headers={"authorization": "Bearer " + token}, response_trailers={}
    )


def review(part="part-a", route="/queue"):
    return Any.pack(ReviewContext(selected_item_id=part, route=route))


def watch(backend, context):
    return backend.watch_case(WatchCaseRequest(case_id=WORK_QUEUE, context=context), caller())


def submit(backend, ctx, context, section_id="step"):
    request = SubmitInputRequest(
        case_id=WORK_QUEUE,
        section_id=section_id,
        context=context,
        input=Oneof("step", StepInput(step_id="s1", done=True)),
    )
    return backend.submit_input(request, ctx)


@pytest.mark.parametrize(
    ("context", "message"),
    [
        (Any(type_url="type.googleapis.com/other.Type"), "Expected ReviewContext"),
        (Any(type_url=CONTEXT_TYPE, value=b"\\x80"), "Cannot decode"),
        (Any(type_url=CONTEXT_TYPE, value=b"a" * 1025), "too large"),
        (review("part-other"), "Select part"),
        *[
            (review(route=route), "local path")
            for route in (
                "",
                "path",
                "/a b",
                "/a?b=c",
                "/a#b",
                "//domain",
                "/a/../b",
                "/" + "a" * 200,
            )
        ],
    ],
)
def test_bad_context_rejected_on_both_calls(backend, context, message):
    async def check():
        ctx = caller()
        for call in (anext(watch(backend, context)), submit(backend, ctx, context)):
            with pytest.raises(ConnectError, match=message) as error:
                await call
            assert error.value.code == Code.INVALID_ARGUMENT
        assert not ctx.response_trailers
        assert not backend._streams

    asyncio.run(check())


def test_context_does_not_grant_permission(backend):
    with pytest.raises(ConnectError) as error:
        asyncio.run(submit(backend, caller("demo-token-guest"), review()))
    assert error.value.code == Code.PERMISSION_DENIED


def test_watches_echo_their_own_routes_and_only_share_checks_within_a_part(backend):
    async def check():
        context = review()
        other = review("part-b", "/details")
        async with (
            aclosing(watch(backend, context)) as first,
            aclosing(watch(backend, review(route="/other"))) as second,
            aclosing(watch(backend, other)) as third,
            aclosing(watch(backend, None)) as plain,
        ):
            a = (await anext(first)).view
            b = (await anext(third)).view
            assert "Part A" in a.sections[0].content.value.text
            assert "Part B" in b.sections[0].content.value.text
            assert [f.value for f in a.sections[-1].content.value.facts] == ["part-a", "/queue"]
            assert (await anext(second)).view.sections[-1].content.value.facts[1].value == "/other"

            ctx = caller()
            step = a.sections[1].id
            with pytest.raises(ConnectError) as error:
                await submit(backend, ctx, other, step)
            assert error.value.code == Code.FAILED_PRECONDITION
            assert not ctx.response_trailers

            await submit(backend, ctx, context, step)
            received = ReviewContext.from_binary(b64decode(ctx.response_trailers[RECEIPT_TRAILER]))
            assert (received.selected_item_id, received.route) == ("part-a", "/queue")
            assert (await anext(first)).view.sections[1].content.value.steps[0].done_by == "Ana"
            same_part = (await anext(second)).view
            assert same_part.sections[1].content.value.steps[0].done
            assert same_part.sections[-1].content.value.facts[1].value == "/other"

            async with aclosing(watch(backend, other)) as again:
                assert not (await anext(again)).view.sections[1].content.value.steps[0].done
            original = (await anext(plain)).view
            assert all(section.id != "review-context" for section in original.sections)
            steps = next(
                s.content.value for s in original.sections if isinstance(s.content.value, NextSteps)
            )
            assert not steps.steps[0].done

    asyncio.run(asyncio.wait_for(check(), timeout=3))
