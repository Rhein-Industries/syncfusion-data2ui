"""Adapts gRPC-Web text requests for the example's binary gRPC-Web endpoint."""

from base64 import b64decode, b64encode
from binascii import Error as Base64Error

from connectrpc.code import Code
from connectrpc.errors import ConnectError

from .web import App, Receive, Scope, Send

TEXT = b"application/grpc-web-text"
BINARY = b"application/grpc-web+proto"


def with_grpc_web_text(api: App) -> App:
    async def app(scope: Scope, receive: Receive, send: Send) -> None:
        headers = scope.get("headers", ())
        content_type = next((value for name, value in headers if name == b"content-type"), b"")
        media_type = content_type.split(b";", 1)[0].strip().lower()
        if scope["type"] != "http" or media_type not in (TEXT, TEXT + b"+proto"):
            await api(scope, receive, send)
            return

        pending = b""
        text_response = False

        async def receive_binary():
            nonlocal pending
            message = await receive()
            if message["type"] != "http.request":
                return message
            encoded = pending + message.get("body", b"")
            # ASGI can split the base64 stream anywhere. Decode complete groups as they arrive.
            length = len(encoded) // 4 * 4 if message.get("more_body", False) else len(encoded)
            try:
                body = b64decode(encoded[:length], validate=True)
            except Base64Error:
                raise ConnectError(Code.INVALID_ARGUMENT, "Invalid gRPC-Web text body") from None
            pending = encoded[length:]
            return {**message, "body": body}

        async def send_text(message):
            nonlocal text_response
            if message["type"] == "http.response.start":
                response_headers = message.get("headers", ())
                text_response = any(
                    name == b"content-type" and value.startswith(b"application/grpc-web")
                    for name, value in response_headers
                )
                if text_response:
                    message = {
                        **message,
                        "headers": [
                            (name, TEXT if name == b"content-type" else value)
                            for name, value in response_headers
                            if name != b"content-length"
                        ],
                    }
            if text_response and message["type"] == "http.response.body":
                # gRPC-Web text permits separately padded chunks, so a frame can flush immediately.
                message = {**message, "body": b64encode(message.get("body", b""))}
            await send(message)

        binary_scope = {
            **scope,
            "headers": [
                (name, BINARY if name in (b"content-type", b"accept") else value)
                for name, value in headers
                if name != b"content-length"
            ],
        }
        await api(binary_scope, receive_binary, send_text)

    return app
