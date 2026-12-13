"""Only the local demo may call the example gRPC-Web service across origins."""

import asyncio

import pytest

from data2ui_backend.development import with_demo_cors


def response(method, origin, path="/rhein.data2ui.v1.Data2UiService/WatchCase"):
    messages = []

    async def send(message):
        messages.append(message)

    async def backend(scope, receive, send):
        headers = [(b"grpc-status", b"16")]
        await send({"type": "http.response.start", "status": 200, "headers": headers})
        await send({"type": "http.response.body", "body": b"data"})

    scope = {"type": "http", "method": method, "path": path, "headers": [(b"origin", origin)]}
    asyncio.run(with_demo_cors(backend)(scope, None, send))
    return messages[0]["status"], dict(messages[0]["headers"]), messages[1]["body"]


@pytest.mark.parametrize("origin", [b"http://localhost:4320", b"http://127.0.0.1:4320"])
def test_demo_preflight_and_response(origin):
    status, headers, body = response("OPTIONS", origin)
    assert (status, body) == (204, b"")
    assert headers[b"access-control-allow-origin"] == origin
    assert headers[b"access-control-allow-methods"] == b"POST"
    assert b"authorization" in headers[b"access-control-allow-headers"]
    status, headers, body = response("POST", origin)
    assert (status, body) == (200, b"data")
    assert headers[b"access-control-allow-origin"] == origin
    assert b"grpc-status" in headers[b"access-control-expose-headers"]
    assert headers[b"grpc-status"] == b"16"


@pytest.mark.parametrize("method", ["OPTIONS", "POST"])
def test_other_origins_and_paths_receive_no_cors_headers(method):
    for origin in (b"https://example.com", b"http://localhost:4321", b"null"):
        assert b"access-control-allow-origin" not in response(method, origin)[1]
    assert b"access-control-allow-origin" not in response(method, b"http://localhost:4320", "/")[1]
