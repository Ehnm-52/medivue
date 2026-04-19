from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

import os
import logging
import uuid
import base64
import json
from datetime import datetime, timezone, timedelta
from typing import List, Optional

import bcrypt
import jwt
from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr

# LLM integration
from emergentintegrations.llm.chat import LlmChat, UserMessage, ImageContent

# ===== Configuration =====
MONGO_URL = os.environ["MONGO_URL"]
DB_NAME = os.environ["DB_NAME"]
JWT_SECRET = os.environ["JWT_SECRET"]
JWT_ALGORITHM = "HS256"
JWT_EXPIRY_DAYS = 7
EMERGENT_LLM_KEY = os.environ.get("EMERGENT_LLM_KEY", "")

client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]

app = FastAPI(title="MediVue API")
api_router = APIRouter(prefix="/api")
security = HTTPBearer(auto_error=False)

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger("medivue")


# ===== Utils =====
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))
    except Exception:
        return False


def create_access_token(user_id: str, email: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "exp": datetime.now(timezone.utc) + timedelta(days=JWT_EXPIRY_DAYS),
        "type": "access",
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


async def get_current_user(credentials: Optional[HTTPAuthorizationCredentials] = Depends(security)) -> dict:
    if credentials is None or not credentials.credentials:
        raise HTTPException(status_code=401, detail="Not authenticated")
    token = credentials.credentials
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0, "password_hash": 0})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


# ===== Models =====
class RegisterInput(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)
    name: str = Field(min_length=1, max_length=80)


class LoginInput(BaseModel):
    email: EmailStr
    password: str


class AuthResponse(BaseModel):
    access_token: str
    user: dict


class ProfileIn(BaseModel):
    name: str
    relation: Optional[str] = "Self"
    color: Optional[str] = "#2B5341"
    avatar_url: Optional[str] = None


class ProfileOut(ProfileIn):
    id: str
    user_id: str
    created_at: str


class PillIn(BaseModel):
    profile_id: str
    name: str
    purpose: Optional[str] = ""
    dosage: Optional[str] = ""
    shape: Optional[str] = ""
    color: Optional[str] = ""
    imprint: Optional[str] = ""
    image_base64: Optional[str] = None  # photo of pill
    times: List[str] = Field(default_factory=list)  # ["08:00", "20:00"]
    days_of_week: List[int] = Field(default_factory=lambda: [0, 1, 2, 3, 4, 5, 6])  # 0=Mon
    stock: int = 0
    low_stock_threshold: int = 5
    notes: Optional[str] = ""


class PillOut(PillIn):
    id: str
    user_id: str
    created_at: str


class DoseLogIn(BaseModel):
    pill_id: str
    profile_id: str
    scheduled_time: str  # "HH:MM"
    scheduled_date: str  # "YYYY-MM-DD"
    status: str  # taken | skipped | missed


class DoseLogOut(DoseLogIn):
    id: str
    user_id: str
    logged_at: str


class IdentifyPillIn(BaseModel):
    image_base64: str


# ===== Auth endpoints =====
@api_router.post("/auth/register", response_model=AuthResponse)
async def register(data: RegisterInput):
    email = data.email.lower().strip()
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    user_id = str(uuid.uuid4())
    user_doc = {
        "id": user_id,
        "email": email,
        "name": data.name,
        "password_hash": hash_password(data.password),
        "role": "user",
        "created_at": now_iso(),
    }
    await db.users.insert_one(user_doc)
    # Auto-create a default "Self" family profile
    profile_id = str(uuid.uuid4())
    await db.profiles.insert_one({
        "id": profile_id,
        "user_id": user_id,
        "name": data.name,
        "relation": "Self",
        "color": "#2B5341",
        "avatar_url": None,
        "created_at": now_iso(),
    })
    token = create_access_token(user_id, email)
    user_out = {k: v for k, v in user_doc.items() if k not in ("password_hash", "_id")}
    return {"access_token": token, "user": user_out}


@api_router.post("/auth/login", response_model=AuthResponse)
async def login(data: LoginInput):
    email = data.email.lower().strip()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(data.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    token = create_access_token(user["id"], user["email"])
    user_out = {k: v for k, v in user.items() if k not in ("password_hash", "_id")}
    return {"access_token": token, "user": user_out}


@api_router.get("/auth/me")
async def me(user: dict = Depends(get_current_user)):
    return user


# ===== Profiles (family members) =====
@api_router.get("/profiles")
async def list_profiles(user: dict = Depends(get_current_user)):
    profiles = await db.profiles.find({"user_id": user["id"]}, {"_id": 0}).to_list(100)
    return profiles


@api_router.post("/profiles")
async def create_profile(data: ProfileIn, user: dict = Depends(get_current_user)):
    doc = {
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "name": data.name,
        "relation": data.relation or "Family",
        "color": data.color or "#2B5341",
        "avatar_url": data.avatar_url,
        "created_at": now_iso(),
    }
    await db.profiles.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api_router.delete("/profiles/{profile_id}")
async def delete_profile(profile_id: str, user: dict = Depends(get_current_user)):
    res = await db.profiles.delete_one({"id": profile_id, "user_id": user["id"]})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Profile not found")
    # Also delete pills under that profile
    await db.pills.delete_many({"profile_id": profile_id, "user_id": user["id"]})
    return {"ok": True}


# ===== Pills =====
@api_router.get("/pills")
async def list_pills(profile_id: Optional[str] = None, user: dict = Depends(get_current_user)):
    q = {"user_id": user["id"]}
    if profile_id:
        q["profile_id"] = profile_id
    pills = await db.pills.find(q, {"_id": 0}).to_list(500)
    return pills


@api_router.post("/pills")
async def create_pill(data: PillIn, user: dict = Depends(get_current_user)):
    # Validate profile belongs to user
    profile = await db.profiles.find_one({"id": data.profile_id, "user_id": user["id"]})
    if not profile:
        raise HTTPException(status_code=400, detail="Invalid profile")
    doc = data.model_dump()
    doc["id"] = str(uuid.uuid4())
    doc["user_id"] = user["id"]
    doc["created_at"] = now_iso()
    await db.pills.insert_one(doc.copy())
    doc.pop("_id", None)
    return doc


@api_router.get("/pills/{pill_id}")
async def get_pill(pill_id: str, user: dict = Depends(get_current_user)):
    pill = await db.pills.find_one({"id": pill_id, "user_id": user["id"]}, {"_id": 0})
    if not pill:
        raise HTTPException(status_code=404, detail="Pill not found")
    return pill


@api_router.put("/pills/{pill_id}")
async def update_pill(pill_id: str, data: PillIn, user: dict = Depends(get_current_user)):
    update = data.model_dump()
    res = await db.pills.update_one({"id": pill_id, "user_id": user["id"]}, {"$set": update})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Pill not found")
    updated = await db.pills.find_one({"id": pill_id, "user_id": user["id"]}, {"_id": 0})
    return updated


@api_router.delete("/pills/{pill_id}")
async def delete_pill(pill_id: str, user: dict = Depends(get_current_user)):
    res = await db.pills.delete_one({"id": pill_id, "user_id": user["id"]})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Pill not found")
    await db.dose_logs.delete_many({"pill_id": pill_id, "user_id": user["id"]})
    return {"ok": True}


# ===== Dose logs (adherence) =====
@api_router.get("/doses")
async def list_doses(
    profile_id: Optional[str] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    user: dict = Depends(get_current_user),
):
    q = {"user_id": user["id"]}
    if profile_id:
        q["profile_id"] = profile_id
    if start_date or end_date:
        date_q = {}
        if start_date:
            date_q["$gte"] = start_date
        if end_date:
            date_q["$lte"] = end_date
        q["scheduled_date"] = date_q
    logs = await db.dose_logs.find(q, {"_id": 0}).sort("logged_at", -1).to_list(1000)
    return logs


@api_router.post("/doses")
async def log_dose(data: DoseLogIn, user: dict = Depends(get_current_user)):
    # Upsert: one log per (pill,date,time)
    filt = {
        "user_id": user["id"],
        "pill_id": data.pill_id,
        "scheduled_date": data.scheduled_date,
        "scheduled_time": data.scheduled_time,
    }
    doc = data.model_dump()
    doc["user_id"] = user["id"]
    doc["logged_at"] = now_iso()
    existing = await db.dose_logs.find_one(filt)
    if existing:
        await db.dose_logs.update_one(filt, {"$set": {"status": data.status, "logged_at": doc["logged_at"]}})
        updated = await db.dose_logs.find_one(filt, {"_id": 0})
        return updated
    doc["id"] = str(uuid.uuid4())
    await db.dose_logs.insert_one(doc.copy())
    # Decrement stock if taken
    if data.status == "taken":
        await db.pills.update_one({"id": data.pill_id, "user_id": user["id"]}, {"$inc": {"stock": -1}})
    doc.pop("_id", None)
    return doc


# ===== AI Pill Identification =====
@api_router.post("/pills/identify")
async def identify_pill(data: IdentifyPillIn, user: dict = Depends(get_current_user)):
    if not EMERGENT_LLM_KEY:
        raise HTTPException(status_code=500, detail="LLM key not configured")
    # Strip data URL prefix if present
    b64 = data.image_base64
    if b64.startswith("data:"):
        b64 = b64.split(",", 1)[-1]

    system_msg = (
        "You are a pharmaceutical identification assistant helping a pill reminder app. "
        "Analyze the photo of a pill, medication, or its bottle/packaging. "
        "Return ONLY a strict JSON object with these keys: "
        "name (string, best-guess medication name or 'Unknown'), "
        "purpose (string, what it's commonly used for - max 1 sentence), "
        "dosage (string, e.g. '500 mg' if visible, else ''), "
        "shape (string, e.g. 'round'), "
        "color (string, e.g. 'white'), "
        "imprint (string, markings visible on the pill, else ''), "
        "confidence (string, 'high'|'medium'|'low'), "
        "notes (string, any safety notes or 'Consult your doctor before taking any medication.'). "
        "Do not include markdown fences, backticks, or any text outside the JSON object. "
        "If you cannot identify the pill, still return the JSON with best-guess values and confidence='low'."
    )

    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"pill-id-{uuid.uuid4()}",
            system_message=system_msg,
        ).with_model("openai", "gpt-4o")

        image = ImageContent(image_base64=b64)
        msg = UserMessage(
            text="Identify this pill or medication. Respond with ONLY the JSON object.",
            file_contents=[image],
        )
        raw = await chat.send_message(msg)
    except Exception as e:
        logger.exception("LLM call failed")
        raise HTTPException(status_code=502, detail=f"AI service error: {str(e)}")

    text = raw.strip() if isinstance(raw, str) else str(raw)
    # Strip code fences
    if text.startswith("```"):
        text = text.strip("`")
        if text.lower().startswith("json"):
            text = text[4:].strip()
    # Try parse JSON
    parsed = None
    try:
        parsed = json.loads(text)
    except Exception:
        # Attempt to find a JSON object inside the text
        import re
        m = re.search(r"\{.*\}", text, re.S)
        if m:
            try:
                parsed = json.loads(m.group(0))
            except Exception:
                parsed = None
    if not isinstance(parsed, dict):
        parsed = {
            "name": "Unknown",
            "purpose": "",
            "dosage": "",
            "shape": "",
            "color": "",
            "imprint": "",
            "confidence": "low",
            "notes": "Could not parse AI response. Please enter details manually.",
        }
    # Ensure all keys exist
    for key in ["name", "purpose", "dosage", "shape", "color", "imprint", "confidence", "notes"]:
        parsed.setdefault(key, "")
    return parsed


@api_router.get("/")
async def root():
    return {"message": "MediVue API"}


# ===== App setup =====
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def on_startup():
    # Indexes
    await db.users.create_index("email", unique=True)
    await db.pills.create_index([("user_id", 1), ("profile_id", 1)])
    await db.dose_logs.create_index([("user_id", 1), ("scheduled_date", 1)])
    await db.profiles.create_index("user_id")

    # Seed admin
    admin_email = os.environ.get("ADMIN_EMAIL", "admin@medivue.com").lower()
    admin_password = os.environ.get("ADMIN_PASSWORD", "admin123")
    existing = await db.users.find_one({"email": admin_email})
    if not existing:
        user_id = str(uuid.uuid4())
        await db.users.insert_one({
            "id": user_id,
            "email": admin_email,
            "name": "Admin",
            "password_hash": hash_password(admin_password),
            "role": "admin",
            "created_at": now_iso(),
        })
        await db.profiles.insert_one({
            "id": str(uuid.uuid4()),
            "user_id": user_id,
            "name": "Admin",
            "relation": "Self",
            "color": "#2B5341",
            "avatar_url": None,
            "created_at": now_iso(),
        })
        logger.info("Seeded admin user")
    elif not verify_password(admin_password, existing["password_hash"]):
        await db.users.update_one(
            {"email": admin_email},
            {"$set": {"password_hash": hash_password(admin_password)}},
        )
        logger.info("Updated admin password from env")

    # Seed demo user
    demo_email = "demo@medivue.com"
    demo_exists = await db.users.find_one({"email": demo_email})
    if not demo_exists:
        demo_id = str(uuid.uuid4())
        await db.users.insert_one({
            "id": demo_id,
            "email": demo_email,
            "name": "Demo User",
            "password_hash": hash_password("demo1234"),
            "role": "user",
            "created_at": now_iso(),
        })
        profile_id = str(uuid.uuid4())
        await db.profiles.insert_one({
            "id": profile_id,
            "user_id": demo_id,
            "name": "Demo User",
            "relation": "Self",
            "color": "#2B5341",
            "avatar_url": None,
            "created_at": now_iso(),
        })
        # Seed a couple of demo pills
        await db.pills.insert_many([
            {
                "id": str(uuid.uuid4()),
                "user_id": demo_id,
                "profile_id": profile_id,
                "name": "Vitamin D3",
                "purpose": "Supports bone and immune health",
                "dosage": "1000 IU",
                "shape": "softgel",
                "color": "yellow",
                "imprint": "",
                "image_base64": None,
                "times": ["08:00"],
                "days_of_week": [0, 1, 2, 3, 4, 5, 6],
                "stock": 30,
                "low_stock_threshold": 5,
                "notes": "Take with breakfast",
                "created_at": now_iso(),
            },
            {
                "id": str(uuid.uuid4()),
                "user_id": demo_id,
                "profile_id": profile_id,
                "name": "Ibuprofen",
                "purpose": "Pain and inflammation relief",
                "dosage": "200 mg",
                "shape": "round",
                "color": "white",
                "imprint": "I-200",
                "image_base64": None,
                "times": ["20:00"],
                "days_of_week": [0, 1, 2, 3, 4, 5, 6],
                "stock": 4,
                "low_stock_threshold": 5,
                "notes": "As needed, with food",
                "created_at": now_iso(),
            },
        ])
        logger.info("Seeded demo user and pills")


@app.on_event("shutdown")
async def on_shutdown():
    client.close()
