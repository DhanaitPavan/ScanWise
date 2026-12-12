from fastapi import APIRouter

from app.api.v1 import (
    admin,
    assistant,
    auth,
    health,
    nutrients,
    products,
    reminders,
    reports,
    scans,
    uploads,
    users,
)

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(auth.router)
api_router.include_router(users.router)
api_router.include_router(uploads.router)
api_router.include_router(scans.router)
api_router.include_router(reports.router)
api_router.include_router(products.router)
api_router.include_router(nutrients.router)
api_router.include_router(assistant.router)
api_router.include_router(reminders.router)
api_router.include_router(admin.router)
