"""Exact application-origin boundary for a local service; not authentication."""

import sqlite3
from urllib.parse import urlsplit
from fastapi.responses import JSONResponse
from starlette.middleware.trustedhost import TrustedHostMiddleware

# Vite development, default preview, and the API's local OpenAPI UI.
DEFAULT_APPLICATION_ORIGINS = tuple(
    f"http://{host}:{port}"
    for host in ("127.0.0.1", "localhost")
    for port in (5174, 4173, 8765)
)


def normalize_origin(value):
    """Accept a serialized loopback origin, never credentials, paths or wildcards."""
    if not isinstance(value, str) or not value or any(c.isspace() for c in value):
        raise ValueError("Expected an origin such as http://127.0.0.1:5174")
    parsed = urlsplit(value)
    host = parsed.hostname
    port = parsed.port  # Also rejects malformed and out-of-range ports.
    if (
        parsed.scheme not in ("http", "https")
        or host not in ("127.0.0.1", "localhost", "::1", "testserver")
        or parsed.username is not None
        or parsed.password is not None
        or parsed.path
        or parsed.query
        or parsed.fragment
    ):
        raise ValueError("Application origins must be exact local HTTP(S) origins")
    authority = f"[{host}]" if host == "::1" else host
    default = 80 if parsed.scheme == "http" else 443
    return f"{parsed.scheme}://{authority}" + (
        f":{port}" if port is not None and port != default else ""
    )


def configure_security(app, *, allowed_origins=None):
    configured = (
        DEFAULT_APPLICATION_ORIGINS if allowed_origins is None else allowed_origins
    )
    # Invalid operator configuration fails at startup instead of relaxing the boundary.
    origins = frozenset(normalize_origin(value) for value in configured)
    app.add_middleware(
        TrustedHostMiddleware,
        allowed_hosts=["127.0.0.1", "localhost", "[::1]", "testserver"],
    )

    @app.middleware("http")
    async def local_requests(request, call_next):
        supplied = request.headers.getlist("origin")
        if len(supplied) > 1:
            return JSONResponse(
                {"detail": "Multiple origins are not allowed"}, status_code=403
            )
        origin = supplied[0] if supplied else None
        if origin is not None:
            try:
                normalized = normalize_origin(origin)
            except ValueError:
                return JSONResponse({"detail": "Invalid origin"}, status_code=403)
            if normalized not in origins:
                return JSONResponse(
                    {"detail": "Origin is not an allowed application origin"},
                    status_code=403,
                )
        if request.method in ("PUT", "POST", "PATCH", "DELETE"):
            fetch_site = request.headers.get("sec-fetch-site")
            if fetch_site == "cross-site" or (
                fetch_site is not None and origin is None
            ):
                return JSONResponse(
                    {"detail": "Browser changes require an allowed application origin"},
                    status_code=403,
                )
            if (
                request.method in ("PUT", "POST", "PATCH")
                and request.headers.get("content-type", "").split(";")[0]
                != "application/json"
            ):
                return JSONResponse({"detail": "Use application/json"}, status_code=415)
        response = await call_next(request)
        response.headers["Cache-Control"] = "no-store"
        response.headers["X-Content-Type-Options"] = "nosniff"
        return response

    @app.exception_handler(sqlite3.OperationalError)
    async def database_unavailable(request, exc):
        return JSONResponse(
            {
                "detail": "Local storage is unavailable or busy. Retry after checking disk space and permissions."
            },
            status_code=503,
        )
