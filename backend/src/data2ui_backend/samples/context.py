"""The demo application's context schema and its two independent review queues."""

import re
from base64 import b64encode
from copy import copy

from connectrpc.code import Code
from connectrpc.errors import ConnectError
from protobuf import Oneof
from protobuf.wkt import Any

from example.review.v1.review_context_pb import ReviewContext
from rhein.data2ui.v1.data2ui_pb import Briefing, CaseView, Section

from ..demo import WORK_QUEUE, facts, steps, view
from ..store import CaseStore

PARTS = {
    "part-a": ("Part A is ready for review.", "Confirm the checklist", "Approve Part A"),
    "part-b": ("Part B has a missing reference.", "Find the reference", "Recheck Part B"),
}
CONTEXT_TYPE = Any.pack(ReviewContext()).type_url
RECEIPT_TRAILER = "demo-review-context"


def decode(case_id: str, context: Any | None) -> ReviewContext | None:
    """Called after the usual permission check on both RPCs. Context never grants access."""
    if context is None:
        return None
    if case_id != WORK_QUEUE or context.type_url != CONTEXT_TYPE:
        raise ConnectError(Code.INVALID_ARGUMENT, "Expected ReviewContext for DEMO-2001")
    if len(context.value) > 1024:
        raise ConnectError(Code.INVALID_ARGUMENT, "ReviewContext is too large")
    try:
        review = ReviewContext.from_binary(context.value)
    except ValueError:
        raise ConnectError(Code.INVALID_ARGUMENT, "Cannot decode ReviewContext") from None
    if review.selected_item_id not in PARTS:
        raise ConnectError(Code.INVALID_ARGUMENT, "Select part-a or part-b")
    path = review.route
    if (
        len(path) > 200
        or not re.fullmatch(r"/[a-zA-Z0-9._~/-]*", path)
        or "//" in path
        or any(segment in {".", ".."} for segment in path.split("/"))
    ):
        raise ConnectError(Code.INVALID_ARGUMENT, "Expected a local path without query or fragment")
    return review


def part_stores() -> dict[str, CaseStore]:
    """Each part has its own assessment and section IDs. Routes do not affect saved inputs."""
    stores = {}
    for part, (summary, *actions) in PARTS.items():
        store = CaseStore()
        store.save(view(WORK_QUEUE, briefing=Briefing(text=summary), next_steps=steps(*actions)))
        stores[part] = store
    return stores


def with_receipt(state: CaseView, review: ReviewContext) -> CaseView:
    """WatchCase shows the decoded fields to this stream only. Never store a caller's route."""
    result = copy(state)
    values = facts(Part=review.selected_item_id, Route=review.route)
    result.sections = [
        *state.sections,
        Section(id="review-context", content=Oneof("facts", values)),
    ]
    return result


def receipt(review: ReviewContext) -> str:
    """The demo interceptor reads this trailer after a successful SubmitInput."""
    decoded = ReviewContext(selected_item_id=review.selected_item_id, route=review.route)
    return b64encode(decoded.to_binary()).decode("ascii")
