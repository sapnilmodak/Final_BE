from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
import secrets
from app.models.database import get_db
from app.models.user_log import User, APIKey
from app.api.auth import get_current_user

router = APIRouter()

@router.post("/create-api-key")
async def create_api_key(current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    new_key = secrets.token_urlsafe(32)
    api_key_entry = APIKey(
        key=new_key,
        user_id=current_user.id
    )
    db.add(api_key_entry)
    await db.commit()
    return {"api_key": new_key}

@router.post("/connect")
async def connect_external_service(data: dict, current_user: User = Depends(get_current_user)):
    # Placeholder for RabbitMQ/Webhook connector configuration
    return {"status": "Integration configured", "type": data.get("type")}
