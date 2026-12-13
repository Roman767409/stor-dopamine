from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_cors_origins
from app.core.errors import register_error_handlers
from app.routers import (
    admin_analytics,
    admin_logs,
    admin_products,
    analytics,
    auth,
    categories,
    chat,
    extras,
    health,
    orders,
    products,
    recommendations,
    users,
    wallet,
)

app = FastAPI()

# Frontend origins from CORS_ORIGINS (comma-separated); the local dev server by default
app.add_middleware(
    CORSMiddleware,
    allow_origins=get_cors_origins(),
    allow_methods=["*"],
    allow_headers=["*"],
)

register_error_handlers(app)

app.include_router(health.router)
app.include_router(products.router)
app.include_router(recommendations.router)
app.include_router(categories.router)
app.include_router(auth.router)
app.include_router(orders.router)
app.include_router(analytics.router, prefix="/api/analytics")
app.include_router(admin_products.router)
app.include_router(admin_logs.router)
app.include_router(admin_analytics.router)
app.include_router(users.router)
app.include_router(wallet.router)
app.include_router(chat.router)
app.include_router(extras.router)
