import logging
from typing import Any

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

logger = logging.getLogger(__name__)


class AppError(Exception):
    """Base application exception mapped to RFC 9457 Problem Details."""

    def __init__(
        self,
        title: str,
        status_code: int = status.HTTP_400_BAD_REQUEST,
        detail: str | None = None,
        code: str = "BAD_REQUEST",
        problem_type: str = "about:blank",
        headers: dict[str, str] | None = None,
    ) -> None:
        self.title = title
        self.status_code = status_code
        self.detail = detail or title
        self.code = code
        self.problem_type = problem_type
        self.headers = headers
        super().__init__(self.detail)


class NotFoundError(AppError):
    def __init__(self, detail: str = "Resource not found", code: str = "NOT_FOUND") -> None:
        super().__init__(title="Resource not found", status_code=status.HTTP_404_NOT_FOUND, detail=detail, code=code)


class UnauthorizedError(AppError):
    def __init__(self, detail: str = "Authentication required", code: str = "UNAUTHORIZED") -> None:
        super().__init__(
            title="Authentication required",
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=detail,
            code=code,
            headers={"WWW-Authenticate": "Bearer"},
        )


class ForbiddenError(AppError):
    def __init__(self, detail: str = "You do not have permission to perform this action", code: str = "FORBIDDEN") -> None:
        super().__init__(title="Access denied", status_code=status.HTTP_403_FORBIDDEN, detail=detail, code=code)


class ConflictError(AppError):
    def __init__(self, detail: str = "Resource conflict", code: str = "CONFLICT") -> None:
        super().__init__(title="Conflict", status_code=status.HTTP_409_CONFLICT, detail=detail, code=code)


class ValidationAppError(AppError):
    def __init__(self, detail: str = "Invalid request", code: str = "VALIDATION_ERROR") -> None:
        super().__init__(
            title="Validation error",
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=detail,
            code=code,
        )


def _problem_response(
    *,
    status_code: int,
    title: str,
    detail: str | None = None,
    code: str | None = None,
    problem_type: str = "about:blank",
    errors: list[dict[str, Any]] | None = None,
    headers: dict[str, str] | None = None,
) -> JSONResponse:
    payload: dict[str, Any] = {
        "type": problem_type,
        "title": title,
        "status": status_code,
    }
    if detail:
        payload["detail"] = detail
    if code:
        payload["code"] = code
    if errors:
        payload["errors"] = errors
    return JSONResponse(
        status_code=status_code,
        content=payload,
        media_type="application/problem+json",
        headers=headers,
    )


def register_exception_handlers(app: FastAPI) -> None:
    """Register centralized RFC 9457 ProblemDetails exception handlers."""

    @app.exception_handler(AppError)
    async def handle_app_error(_request: Request, exc: AppError) -> JSONResponse:
        return _problem_response(
            status_code=exc.status_code,
            title=exc.title,
            detail=exc.detail,
            code=exc.code,
            problem_type=exc.problem_type,
            headers=exc.headers,
        )

    @app.exception_handler(StarletteHTTPException)
    async def handle_http_exception(_request: Request, exc: StarletteHTTPException) -> JSONResponse:
        detail = exc.detail if isinstance(exc.detail, str) else str(exc.detail)
        return _problem_response(
            status_code=exc.status_code,
            title=detail,
            detail=detail,
            code=f"HTTP_{exc.status_code}",
            headers=exc.headers,
        )

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(_request: Request, exc: RequestValidationError) -> JSONResponse:
        formatted_errors = [
            {
                "loc": list(err.get("loc", ())),
                "msg": err.get("msg", "Invalid value"),
                "type": err.get("type", "value_error"),
            }
            for err in exc.errors()
        ]
        summary = "; ".join(f"{'.'.join(str(x) for x in e['loc'])}: {e['msg']}" for e in formatted_errors)
        return _problem_response(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            title="Request validation failed",
            detail=summary or "One or more request fields are invalid.",
            code="VALIDATION_ERROR",
            errors=formatted_errors,
        )

    @app.exception_handler(Exception)
    async def handle_unexpected_error(request: Request, exc: Exception) -> JSONResponse:
        logger.exception("Unhandled exception during %s %s", request.method, request.url.path, exc_info=exc)
        return _problem_response(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            title="Internal server error",
            detail="An unexpected error occurred.",
            code="INTERNAL_SERVER_ERROR",
        )
