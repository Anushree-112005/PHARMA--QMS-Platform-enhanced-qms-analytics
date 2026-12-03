from datetime import datetime, timedelta, timezone
from typing import Optional, List
from jose import JWTError, jwt
from passlib.context import CryptContext
from fastapi import HTTPException, status, Depends, Request
from fastapi.security import OAuth2PasswordBearer
from backend.app.core.config import settings

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl=f"{settings.API_V1_STR}/auth/token", auto_error=False)

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password: str) -> str:
    return pwd_context.hash(password)

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)

class CurrentUser:
    def __init__(self, username: str, role: str, email: str, id: str, department: str = "Quality Assurance", full_name: str = ""):
        self.username = username
        self.role = role
        self.email = email
        self.id = id
        self.department = department
        self.full_name = full_name or username

async def get_current_user(token: Optional[str] = Depends(oauth2_scheme)) -> CurrentUser:
    credentials_error = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Your session is missing, invalid, or expired. Sign in again.",
        headers={"WWW-Authenticate": "Bearer"}
    )
    if not token or token in ("null", "undefined", "", "None"):
        raise credentials_error
        
    try:
        payload = jwt.decode(
            token,
            settings.SECRET_KEY,
            algorithms=[settings.ALGORITHM],
            options={"require_exp": True, "require_sub": True}
        )
        from backend.app.api.auth import DEMO_USERS
        username = payload.get("sub")
        account = DEMO_USERS.get(username)
        if not account or payload.get("id") != account["id"]:
            raise credentials_error
        return CurrentUser(
            username=username,
            role=account["role"],
            email=account["email"],
            id=account["id"],
            department=account.get("department", "Quality Assurance"),
            full_name=account.get("full_name", username)
        )
    except JWTError:
        raise credentials_error

def require_roles(allowed_roles: List[str]):
    async def role_checker(user: CurrentUser = Depends(get_current_user)):
        if user.role == "Admin" or user.role in allowed_roles:
            return user
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Operation not permitted for role '{user.role}'. Required: {allowed_roles}"
        )
    return role_checker

async def protect_api_mutation(request: Request, user: CurrentUser = Depends(get_current_user)):
    """Enforce read-only roles on every registered application API, not just UI controls."""
    if request.method not in {'GET', 'HEAD', 'OPTIONS'} and request.url.path != '/api/v1/knowledge/query':
        from backend.app.services.qms_workflow import authorize
        authorize(user)
    return user
