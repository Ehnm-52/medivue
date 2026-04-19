import pytest
import requests
import os
from pathlib import Path

# Read EXPO_PUBLIC_BACKEND_URL from frontend .env
frontend_env = Path("/app/frontend/.env")
BASE_URL = None
if frontend_env.exists():
    for line in frontend_env.read_text().splitlines():
        if line.startswith("EXPO_PUBLIC_BACKEND_URL="):
            BASE_URL = line.split("=", 1)[1].strip().rstrip("/")
            break

if not BASE_URL:
    raise RuntimeError("EXPO_PUBLIC_BACKEND_URL not found in /app/frontend/.env")

@pytest.fixture
def api_client():
    """Shared requests session"""
    session = requests.Session()
    session.headers.update({"Content-Type": "application/json"})
    return session

@pytest.fixture
def demo_token(api_client):
    """Get demo user token"""
    response = api_client.post(f"{BASE_URL}/api/auth/login", json={
        "email": "demo@medivue.com",
        "password": "demo1234"
    })
    if response.status_code != 200:
        pytest.skip(f"Demo login failed: {response.status_code}")
    return response.json()["access_token"]

@pytest.fixture
def admin_token(api_client):
    """Get admin token"""
    response = api_client.post(f"{BASE_URL}/api/auth/login", json={
        "email": "admin@medivue.com",
        "password": "admin123"
    })
    if response.status_code != 200:
        pytest.skip(f"Admin login failed: {response.status_code}")
    return response.json()["access_token"]
