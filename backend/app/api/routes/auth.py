from fastapi import APIRouter, Header, HTTPException
from typing import Optional

from app.models.schemas import (
    AuthResponse,
    GuestRequest,
    ResetPasswordRequest,
    SignInRequest,
    SignUpRequest,
    UpdateProfileRequest,
    UserOut,
)
from app.services import db_service

router = APIRouter()


def _extract_user_id(authorization: Optional[str]) -> str:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Missing or invalid authorization token")
    token = authorization.split(" ", 1)[1].strip()
    payload = db_service.decode_access_token(token)
    if not payload or not payload.get("sub"):
        raise HTTPException(status_code=401, detail="Session expired or invalid")
    return str(payload["sub"])


@router.post("/signup", response_model=AuthResponse)
async def sign_up(request: SignUpRequest):
    try:
        user = db_service.create_user(request.email, request.password, request.full_name)
        token = db_service.create_access_token(user)
        return AuthResponse(
            access_token=token,
            user_id=user["id"],
            email=user["email"],
            full_name=user["full_name"],
            role=user["role"],
            user=UserOut(**user),
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Sign up failed: {str(e)}")


@router.post("/signin", response_model=AuthResponse)
async def sign_in(request: SignInRequest):
    user = db_service.authenticate_user(request.email, request.password)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid email or password")
    token = db_service.create_access_token(user)
    return AuthResponse(
        access_token=token,
        user_id=user["id"],
        email=user["email"],
        full_name=user["full_name"],
        role=user["role"],
        user=UserOut(**user),
    )


@router.post("/guest", response_model=AuthResponse)
async def guest_session(request: Optional[GuestRequest] = None):
    name = request.full_name if request else "Guest Builder"
    user = db_service.create_guest_user(name)
    token = db_service.create_access_token(user)
    return AuthResponse(
        access_token=token,
        user_id=user["id"],
        email=user["email"],
        full_name=user["full_name"],
        role=user["role"],
        user=UserOut(**user),
    )


@router.get("/me", response_model=UserOut)
async def get_me(authorization: Optional[str] = Header(default=None)):
    uid = _extract_user_id(authorization)
    user = db_service.get_user_by_id(uid)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return UserOut(**user)


@router.patch("/profile", response_model=UserOut)
async def update_profile(
    request: UpdateProfileRequest,
    authorization: Optional[str] = Header(default=None),
):
    uid = _extract_user_id(authorization)
    updated = db_service.update_user_profile(uid, request.full_name, request.avatar_url)
    if not updated:
        raise HTTPException(status_code=404, detail="User not found")
    return UserOut(**updated)


@router.post("/reset-password")
async def reset_password(request: ResetPasswordRequest):
    try:
        ok = db_service.reset_user_password(request.email, request.new_password)
        if not ok:
            raise HTTPException(status_code=404, detail="No account found with that email")
        return {"success": True, "message": "Password updated. You can now sign in."}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
