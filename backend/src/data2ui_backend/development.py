"""Allow the Angular development server to call port 5090 directly in the endpoint sample."""

from .server import app as api
from .web import App, Receive, Scope, Send

ORIGINS = {b"http://localhost:4320", b"http://127.0.0.1:4320", b"http://[::1]:4320"}


def with_demo_cors(backend: App) -> App:
    async def app(scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http" or not scope["path"].startswith(
            "/rhein.data2ui.v1.Data2UiService/"
        ):
            await backend(scope, receive, send)
            return
        origin = dict(scope.get("headers", ())).get(b"origin")
        if origin not in ORIGINS:
            await backend(scope, receive, send)
            return

        headers = [(b"access-control-allow-origin", origin), (b"vary", b"Origin")]
        if scope["method"] == "OPTIONS":
            headers += [
                (b"access-control-allow-methods", b"POST"),
                (
                    b"access-control-allow-headers",
                    b"authorization, content-type, grpc-timeout, x-grpc-web, x-user-agent",
                ),
            ]
            await send({"type": "http.response.start", "status": 204, "headers": headers})
            await send({"type": "http.response.body", "body": b""})
            return

        headers.append(
            (
                b"access-control-expose-headers",
                b"grpc-status, grpc-message, grpc-status-details-bin",
            )
        )

        async def send_response(message):
            if message["type"] == "http.response.start":
                message = {**message, "headers": [*message.get("headers", ()), *headers]}
            await send(message)

        await backend(scope, receive, send_response)

    return app


# The container and the standalone server keep their original same-origin behavior.
app = with_demo_cors(api)
