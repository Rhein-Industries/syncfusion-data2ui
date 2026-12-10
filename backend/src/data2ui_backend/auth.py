"""Who is asking? Read from the bearer token that the web UI sends with every call.

The tokens here are invented. A real backend verifies the signature, issuer, audience and expiry of
the token (for example a JWT against the keys of the identity provider) before it trusts anything in
it.

A stream must not outlive its token: when the token expires, a real backend ends the stream with
UNAUTHENTICATED, and the web UI reconnects with the token that is current by then.
"""

from __future__ import annotations

from connectrpc.code import Code
from connectrpc.errors import ConnectError
from connectrpc.request import RequestContext

PEOPLE = {
    "demo-token": "Demo operator",
    "demo-token-ana": "Ana",
    "demo-token-ben": "Ben",
    "demo-token-guest": "Guest",
}


def current_person(ctx: RequestContext) -> str:
    """The person behind the token. Never read the person from the message itself."""
    scheme, _, token = (ctx.request_headers.get("authorization") or "").partition(" ")
    person = PEOPLE.get(token.strip()) if scheme.lower() == "bearer" else None
    if person is None:
        raise ConnectError(Code.UNAUTHENTICATED, "The token is missing, unknown or expired")
    return person
