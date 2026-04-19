# Backend API tests for MediVue
# Tests: health, auth, profiles, pills, doses, AI identification

import pytest
import requests
import os
import base64
import uuid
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

class TestHealth:
    """Health check endpoint"""

    def test_health_check(self, api_client):
        response = api_client.get(f"{BASE_URL}/api/")
        assert response.status_code == 200
        data = response.json()
        assert "message" in data
        assert data["message"] == "MediVue API"


class TestAuth:
    """Authentication endpoints"""

    def test_register_creates_user_and_profile(self, api_client):
        """POST /api/auth/register creates user + returns access_token + auto-creates Self profile"""
        email = f"test_{uuid.uuid4().hex[:8]}@medivue.com"
        response = api_client.post(f"{BASE_URL}/api/auth/register", json={
            "email": email,
            "password": "test1234",
            "name": "Test User"
        })
        assert response.status_code == 200
        data = response.json()
        assert "access_token" in data
        assert "user" in data
        assert data["user"]["email"] == email
        assert data["user"]["name"] == "Test User"
        
        # Verify Self profile was auto-created
        token = data["access_token"]
        profiles_response = api_client.get(
            f"{BASE_URL}/api/profiles",
            headers={"Authorization": f"Bearer {token}"}
        )
        assert profiles_response.status_code == 200
        profiles = profiles_response.json()
        assert len(profiles) >= 1
        self_profile = next((p for p in profiles if p["relation"] == "Self"), None)
        assert self_profile is not None
        assert self_profile["name"] == "Test User"

    def test_login_with_demo_credentials(self, api_client):
        """POST /api/auth/login with demo@medivue.com / demo1234 returns access_token and user"""
        response = api_client.post(f"{BASE_URL}/api/auth/login", json={
            "email": "demo@medivue.com",
            "password": "demo1234"
        })
        assert response.status_code == 200
        data = response.json()
        assert "access_token" in data
        assert "user" in data
        assert data["user"]["email"] == "demo@medivue.com"
        assert data["user"]["name"] == "Demo User"

    def test_login_wrong_password_returns_401(self, api_client):
        """Auth: login with wrong password returns 401"""
        response = api_client.post(f"{BASE_URL}/api/auth/login", json={
            "email": "demo@medivue.com",
            "password": "wrongpassword"
        })
        assert response.status_code == 401
        data = response.json()
        assert "detail" in data

    def test_get_me_with_bearer_token(self, api_client, demo_token):
        """GET /api/auth/me with Bearer token returns current user"""
        response = api_client.get(
            f"{BASE_URL}/api/auth/me",
            headers={"Authorization": f"Bearer {demo_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert data["email"] == "demo@medivue.com"
        assert "id" in data
        assert "password_hash" not in data

    def test_get_me_without_token_returns_401(self, api_client):
        """GET /api/auth/me without token returns 401"""
        response = api_client.get(f"{BASE_URL}/api/auth/me")
        assert response.status_code == 401


class TestProfiles:
    """Profile (family member) endpoints"""

    def test_list_profiles(self, api_client, demo_token):
        """GET /api/profiles returns profiles for current user"""
        response = api_client.get(
            f"{BASE_URL}/api/profiles",
            headers={"Authorization": f"Bearer {demo_token}"}
        )
        assert response.status_code == 200
        profiles = response.json()
        assert isinstance(profiles, list)
        assert len(profiles) >= 1
        # Demo user should have a Self profile
        assert any(p["relation"] == "Self" for p in profiles)

    def test_create_profile(self, api_client, demo_token):
        """POST /api/profiles creates a new profile"""
        response = api_client.post(
            f"{BASE_URL}/api/profiles",
            headers={"Authorization": f"Bearer {demo_token}"},
            json={
                "name": "TEST_Family Member",
                "relation": "Child",
                "color": "#FF5733"
            }
        )
        assert response.status_code == 200
        data = response.json()
        assert data["name"] == "TEST_Family Member"
        assert data["relation"] == "Child"
        assert data["color"] == "#FF5733"
        assert "id" in data
        
        # Verify persistence
        profile_id = data["id"]
        get_response = api_client.get(
            f"{BASE_URL}/api/profiles",
            headers={"Authorization": f"Bearer {demo_token}"}
        )
        assert get_response.status_code == 200
        profiles = get_response.json()
        assert any(p["id"] == profile_id for p in profiles)

    def test_delete_profile(self, api_client, demo_token):
        """DELETE /api/profiles/{id} deletes profile"""
        # Create a profile to delete
        create_response = api_client.post(
            f"{BASE_URL}/api/profiles",
            headers={"Authorization": f"Bearer {demo_token}"},
            json={"name": "TEST_ToDelete", "relation": "Other"}
        )
        assert create_response.status_code == 200
        profile_id = create_response.json()["id"]
        
        # Delete it
        delete_response = api_client.delete(
            f"{BASE_URL}/api/profiles/{profile_id}",
            headers={"Authorization": f"Bearer {demo_token}"}
        )
        assert delete_response.status_code == 200
        
        # Verify it's gone
        get_response = api_client.get(
            f"{BASE_URL}/api/profiles",
            headers={"Authorization": f"Bearer {demo_token}"}
        )
        profiles = get_response.json()
        assert not any(p["id"] == profile_id for p in profiles)


class TestPills:
    """Pill CRUD endpoints"""

    def test_list_pills_returns_seeded_pills(self, api_client, demo_token):
        """GET /api/pills returns seeded pills for demo user (Vitamin D3, Ibuprofen)"""
        response = api_client.get(
            f"{BASE_URL}/api/pills",
            headers={"Authorization": f"Bearer {demo_token}"}
        )
        assert response.status_code == 200
        pills = response.json()
        assert isinstance(pills, list)
        assert len(pills) >= 2
        pill_names = [p["name"] for p in pills]
        assert "Vitamin D3" in pill_names
        assert "Ibuprofen" in pill_names

    def test_create_pill(self, api_client, demo_token):
        """POST /api/pills creates a new pill tied to profile"""
        # Get demo user's profile
        profiles_response = api_client.get(
            f"{BASE_URL}/api/profiles",
            headers={"Authorization": f"Bearer {demo_token}"}
        )
        profiles = profiles_response.json()
        profile_id = profiles[0]["id"]
        
        # Create pill
        response = api_client.post(
            f"{BASE_URL}/api/pills",
            headers={"Authorization": f"Bearer {demo_token}"},
            json={
                "profile_id": profile_id,
                "name": "TEST_Aspirin",
                "purpose": "Pain relief",
                "dosage": "500mg",
                "shape": "round",
                "color": "white",
                "times": ["09:00", "21:00"],
                "stock": 20,
                "low_stock_threshold": 5
            }
        )
        assert response.status_code == 200
        data = response.json()
        assert data["name"] == "TEST_Aspirin"
        assert data["dosage"] == "500mg"
        assert data["stock"] == 20
        assert "id" in data
        
        # Verify persistence
        pill_id = data["id"]
        get_response = api_client.get(
            f"{BASE_URL}/api/pills/{pill_id}",
            headers={"Authorization": f"Bearer {demo_token}"}
        )
        assert get_response.status_code == 200
        assert get_response.json()["name"] == "TEST_Aspirin"

    def test_get_pill_by_id(self, api_client, demo_token):
        """GET /api/pills/{id} returns pill details"""
        # Get first pill
        list_response = api_client.get(
            f"{BASE_URL}/api/pills",
            headers={"Authorization": f"Bearer {demo_token}"}
        )
        pills = list_response.json()
        pill_id = pills[0]["id"]
        
        # Get by ID
        response = api_client.get(
            f"{BASE_URL}/api/pills/{pill_id}",
            headers={"Authorization": f"Bearer {demo_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert data["id"] == pill_id
        assert "name" in data

    def test_update_pill(self, api_client, demo_token):
        """PUT /api/pills/{id} updates pill"""
        # Create a pill to update
        profiles_response = api_client.get(
            f"{BASE_URL}/api/profiles",
            headers={"Authorization": f"Bearer {demo_token}"}
        )
        profile_id = profiles_response.json()[0]["id"]
        
        create_response = api_client.post(
            f"{BASE_URL}/api/pills",
            headers={"Authorization": f"Bearer {demo_token}"},
            json={
                "profile_id": profile_id,
                "name": "TEST_Original",
                "dosage": "100mg",
                "stock": 10
            }
        )
        pill_id = create_response.json()["id"]
        
        # Update it
        update_response = api_client.put(
            f"{BASE_URL}/api/pills/{pill_id}",
            headers={"Authorization": f"Bearer {demo_token}"},
            json={
                "profile_id": profile_id,
                "name": "TEST_Updated",
                "dosage": "200mg",
                "stock": 15
            }
        )
        assert update_response.status_code == 200
        data = update_response.json()
        assert data["name"] == "TEST_Updated"
        assert data["dosage"] == "200mg"
        assert data["stock"] == 15
        
        # Verify persistence
        get_response = api_client.get(
            f"{BASE_URL}/api/pills/{pill_id}",
            headers={"Authorization": f"Bearer {demo_token}"}
        )
        assert get_response.json()["name"] == "TEST_Updated"

    def test_delete_pill(self, api_client, demo_token):
        """DELETE /api/pills/{id} deletes pill"""
        # Create a pill to delete
        profiles_response = api_client.get(
            f"{BASE_URL}/api/profiles",
            headers={"Authorization": f"Bearer {demo_token}"}
        )
        profile_id = profiles_response.json()[0]["id"]
        
        create_response = api_client.post(
            f"{BASE_URL}/api/pills",
            headers={"Authorization": f"Bearer {demo_token}"},
            json={
                "profile_id": profile_id,
                "name": "TEST_ToDelete",
                "stock": 5
            }
        )
        pill_id = create_response.json()["id"]
        
        # Delete it
        delete_response = api_client.delete(
            f"{BASE_URL}/api/pills/{pill_id}",
            headers={"Authorization": f"Bearer {demo_token}"}
        )
        assert delete_response.status_code == 200
        
        # Verify it's gone
        get_response = api_client.get(
            f"{BASE_URL}/api/pills/{pill_id}",
            headers={"Authorization": f"Bearer {demo_token}"}
        )
        assert get_response.status_code == 404


class TestDoseLogs:
    """Dose log (adherence tracking) endpoints"""

    def test_create_dose_log_and_decrement_stock(self, api_client, demo_token):
        """POST /api/doses creates a dose log and decrements stock when status=taken"""
        # Get a pill
        pills_response = api_client.get(
            f"{BASE_URL}/api/pills",
            headers={"Authorization": f"Bearer {demo_token}"}
        )
        pills = pills_response.json()
        pill = next((p for p in pills if p["stock"] > 0), pills[0])
        initial_stock = pill["stock"]
        
        # Use a unique date/time to avoid conflicts with existing logs
        # Use a future date to ensure uniqueness across test runs
        import datetime
        future_date = (datetime.datetime.now() + datetime.timedelta(days=10)).strftime("%Y-%m-%d")
        unique_time = f"{datetime.datetime.now().hour:02d}:{datetime.datetime.now().minute:02d}:{datetime.datetime.now().second:02d}"
        
        # Create dose log with status=taken
        response = api_client.post(
            f"{BASE_URL}/api/doses",
            headers={"Authorization": f"Bearer {demo_token}"},
            json={
                "pill_id": pill["id"],
                "profile_id": pill["profile_id"],
                "scheduled_time": unique_time,
                "scheduled_date": future_date,
                "status": "taken"
            }
        )
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "taken"
        assert "id" in data
        
        # Verify stock was decremented
        pill_response = api_client.get(
            f"{BASE_URL}/api/pills/{pill['id']}",
            headers={"Authorization": f"Bearer {demo_token}"}
        )
        updated_pill = pill_response.json()
        assert updated_pill["stock"] == initial_stock - 1

    def test_dose_log_upsert_by_pill_date_time(self, api_client, demo_token):
        """POST /api/doses upserts by (pill, date, time)"""
        pills_response = api_client.get(
            f"{BASE_URL}/api/pills",
            headers={"Authorization": f"Bearer {demo_token}"}
        )
        pill = pills_response.json()[0]
        
        # Create first log
        first_response = api_client.post(
            f"{BASE_URL}/api/doses",
            headers={"Authorization": f"Bearer {demo_token}"},
            json={
                "pill_id": pill["id"],
                "profile_id": pill["profile_id"],
                "scheduled_time": "12:00",
                "scheduled_date": "2026-04-20",
                "status": "skipped"
            }
        )
        assert first_response.status_code == 200
        
        # Update same slot
        second_response = api_client.post(
            f"{BASE_URL}/api/doses",
            headers={"Authorization": f"Bearer {demo_token}"},
            json={
                "pill_id": pill["id"],
                "profile_id": pill["profile_id"],
                "scheduled_time": "12:00",
                "scheduled_date": "2026-04-20",
                "status": "taken"
            }
        )
        assert second_response.status_code == 200
        data = second_response.json()
        assert data["status"] == "taken"

    def test_list_doses_with_date_filters(self, api_client, demo_token):
        """GET /api/doses with date filters"""
        response = api_client.get(
            f"{BASE_URL}/api/doses",
            headers={"Authorization": f"Bearer {demo_token}"},
            params={
                "start_date": "2026-04-01",
                "end_date": "2026-04-30"
            }
        )
        assert response.status_code == 200
        logs = response.json()
        assert isinstance(logs, list)


class TestAIIdentification:
    """AI pill identification endpoint"""

    def test_identify_pill_with_real_image(self, api_client, demo_token):
        """POST /api/pills/identify with a real base64 pill image returns JSON"""
        # Create a small real JPEG image (1x1 red pixel)
        # This is a minimal valid JPEG
        jpeg_bytes = base64.b64decode(
            "/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0a"
            "HBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIy"
            "MjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAEDASIA"
            "AhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEB"
            "AQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCwAA8A"
        )
        b64_image = base64.b64encode(jpeg_bytes).decode("utf-8")
        
        response = api_client.post(
            f"{BASE_URL}/api/pills/identify",
            headers={"Authorization": f"Bearer {demo_token}"},
            json={"image_base64": b64_image}
        )
        assert response.status_code == 200
        data = response.json()
        
        # Verify all required fields are present
        required_fields = ["name", "purpose", "dosage", "shape", "color", "imprint", "confidence", "notes"]
        for field in required_fields:
            assert field in data, f"Missing field: {field}"
        
        # Confidence should be one of the expected values
        assert data["confidence"] in ["high", "medium", "low", ""]
