"""Deployment settings: DATABASE_URL normalization and the CORS origins list."""

import pytest
from sqlalchemy.engine import make_url

import app.database as app_database
from app.core.config import (
    DEFAULT_CORS_ORIGINS,
    get_cors_origins,
    normalize_database_url,
    parse_cors_origins,
)

# --- DATABASE_URL ---


@pytest.mark.parametrize(
    "raw",
    [
        # Render's internal / external URL forms
        "postgres://user:secret@dpg-abc-a/dopaminestore",
        "postgresql://user:secret@dpg-abc-a.frankfurt-postgres.render.com/dopaminestore",
    ],
)
def test_render_style_urls_get_the_psycopg2_driver(raw):
    url = normalize_database_url(raw)
    assert url.startswith("postgresql+psycopg2://")
    # Only the scheme changes
    assert url.split("://", 1)[1] == raw.split("://", 1)[1]
    assert make_url(url).drivername == "postgresql+psycopg2"


def test_local_docker_url_keeps_host_port_and_database():
    url = normalize_database_url("postgresql://dopamine:pw@localhost:5433/dopaminestore")
    parsed = make_url(url)
    assert url == "postgresql+psycopg2://dopamine:pw@localhost:5433/dopaminestore"
    assert (parsed.host, parsed.port, parsed.database) == ("localhost", 5433, "dopaminestore")


@pytest.mark.parametrize(
    "raw",
    [
        "postgresql+psycopg2://dopamine:pw@localhost:5433/dopaminestore",
        "sqlite:///./local.db",
    ],
)
def test_urls_with_a_driver_are_unchanged(raw):
    assert normalize_database_url(raw) == raw


def test_url_encoded_password_and_spaces():
    url = normalize_database_url("  postgres://user:p%40ss@host:5432/db?sslmode=require \n")
    assert url == "postgresql+psycopg2://user:p%40ss@host:5432/db?sslmode=require"
    assert make_url(url).password == "p@ss"


@pytest.mark.parametrize("raw", [None, "", "   "])
def test_missing_database_url_is_a_clear_error(raw):
    with pytest.raises(RuntimeError, match="DATABASE_URL"):
        normalize_database_url(raw)


def test_app_engine_uses_the_normalized_url():
    assert app_database.engine.url.drivername == "postgresql+psycopg2"
    assert app_database.DATABASE_URL == normalize_database_url(app_database.DATABASE_URL)


# --- CORS_ORIGINS ---


@pytest.mark.parametrize("raw", [None, "", " ,  , "])
def test_cors_defaults_to_the_local_dev_server(raw):
    assert parse_cors_origins(raw) == ["http://localhost:5173", "http://127.0.0.1:5173"]
    assert parse_cors_origins(raw) == list(DEFAULT_CORS_ORIGINS)


def test_cors_list_is_split_trimmed_and_without_trailing_slash():
    raw = " https://dopamine.onrender.com/ , http://localhost:5173,,https://www.example.com "
    assert parse_cors_origins(raw) == [
        "https://dopamine.onrender.com",
        "http://localhost:5173",
        "https://www.example.com",
    ]


def test_cors_origins_are_read_from_the_environment(monkeypatch):
    monkeypatch.setenv("CORS_ORIGINS", "https://dopamine.onrender.com")
    assert get_cors_origins() == ["https://dopamine.onrender.com"]
    monkeypatch.delenv("CORS_ORIGINS")
    assert get_cors_origins() == list(DEFAULT_CORS_ORIGINS)


def _preflight(client, origin):
    return client.options(
        "/api/health",
        headers={"Origin": origin, "Access-Control-Request-Method": "GET"},
    )


def test_cors_preflight_allows_configured_origins_only(client):
    # The app read CORS_ORIGINS at import; by default both local dev server names
    for origin in get_cors_origins():
        response = _preflight(client, origin)
        assert response.status_code == 200
        assert response.headers["access-control-allow-origin"] == origin

    response = _preflight(client, "https://evil.example.com")
    assert response.status_code == 400
    assert "access-control-allow-origin" not in response.headers
