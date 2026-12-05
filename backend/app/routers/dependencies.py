"""Shared router dependencies that are not tied to one resource."""

from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.database import get_db
from app.models import User

# Does not raise by itself when the header is missing
optional_bearer = HTTPBearer(auto_error=False)


# Optional authentication: no Authorization header -> guest (None).
# A header that is present must hold a valid bearer token, otherwise 401,
# exactly like the endpoints that require a user.
def get_optional_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(optional_bearer),
    db: Session = Depends(get_db),
) -> User | None:
    if "authorization" not in request.headers:
        return None
    if credentials is None:
        # Wrong scheme ("Basic ...") or an empty "Bearer"
        raise HTTPException(status_code=401, detail="Invalid token")
    return get_current_user(credentials, db)
