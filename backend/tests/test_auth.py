import pytest
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_public_endpoints():
    response = client.get("/")
    assert response.status_code == 200
    assert response.json()["app"] == "FinTrack API"

    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_auth_full_lifecycle():
    # 1. Register first user (should become Administrator)
    admin_email = "admin@fintrack.org"
    admin_pass = "AdminPass123!"
    reg_response = client.post("/api/v1/auth/register", json={
        "email": admin_email,
        "password": admin_pass,
        "full_name": "System Administrator",
        "default_currency": "INR"
    })
    
    if reg_response.status_code == 201:
        admin_data = reg_response.json()
        assert admin_data["email"] == admin_email
        assert admin_data["role"] == "Administrator"
    else:
        assert reg_response.status_code == 409

    # 2. Login as Administrator
    login_response = client.post("/api/v1/auth/login", json={
        "email": admin_email,
        "password": admin_pass
    })
    assert login_response.status_code == 200
    admin_tokens = login_response.json()
    assert "access_token" in admin_tokens
    assert "refresh_token" in admin_tokens
    admin_auth_header = {"Authorization": f"Bearer {admin_tokens['access_token']}"}

    # 3. Access Protected /users/me
    me_response = client.get("/api/v1/users/me", headers=admin_auth_header)
    assert me_response.status_code == 200
    assert me_response.json()["email"] == admin_email

    # 4. Register a second user (must become regular User)
    user_email = "alex.kumar@example.com"
    user_pass = "UserPassword123!"
    reg_user_resp = client.post("/api/v1/auth/register", json={
        "email": user_email,
        "password": user_pass,
        "full_name": "Alex Kumar",
        "default_currency": "INR"
    })
    if reg_user_resp.status_code == 201:
        assert reg_user_resp.json()["role"] == "User"
    else:
        assert reg_user_resp.status_code == 409

    # 5. Login as regular User
    user_login = client.post("/api/v1/auth/login", json={
        "email": user_email,
        "password": user_pass
    })
    assert user_login.status_code == 200
    user_tokens = user_login.json()
    user_auth_header = {"Authorization": f"Bearer {user_tokens['access_token']}"}

    # 6. Test RBAC: Regular User cannot access Admin endpoints
    admin_check = client.get("/api/v1/admin/users", headers=user_auth_header)
    assert admin_check.status_code == 403

    # Administrator CAN access Admin endpoints
    admin_list = client.get("/api/v1/admin/users", headers=admin_auth_header)
    assert admin_list.status_code == 200
    assert len(admin_list.json()) >= 1

    # Administrator health check
    health_check = client.get("/api/v1/admin/health", headers=admin_auth_header)
    assert health_check.status_code == 200
    assert health_check.json()["status"] == "healthy"
    assert health_check.json()["database"]["status"] == "connected"

    # 7. Test Refresh Token Rotation
    refresh_resp = client.post("/api/v1/auth/refresh", json={
        "refresh_token": user_tokens["refresh_token"]
    })
    assert refresh_resp.status_code == 200
    new_user_tokens = refresh_resp.json()
    assert new_user_tokens["access_token"] != user_tokens["access_token"]
    assert new_user_tokens["refresh_token"] != user_tokens["refresh_token"]

    # Reusing the old refresh token must be rejected (Token Rotation Security)
    reuse_resp = client.post("/api/v1/auth/refresh", json={
        "refresh_token": user_tokens["refresh_token"]
    })
    assert reuse_resp.status_code == 401

    # 8. Test Forgot Password and Reset Password
    forgot_resp = client.post("/api/v1/auth/forgot-password", json={
        "email": user_email
    })
    assert forgot_resp.status_code == 200
    reset_token = forgot_resp.json().get("reset_token")
    assert reset_token is not None

    new_pass = "BrandNewSecretPass456!"
    reset_resp = client.post("/api/v1/auth/reset-password", json={
        "token": reset_token,
        "new_password": new_pass
    })
    assert reset_resp.status_code == 200

    # Old password should now fail
    old_login = client.post("/api/v1/auth/login", json={
        "email": user_email,
        "password": user_pass
    })
    assert old_login.status_code == 401

    # New password should succeed
    new_login = client.post("/api/v1/auth/login", json={
        "email": user_email,
        "password": new_pass
    })
    assert new_login.status_code == 200

    # 9. Test User Profile Update
    updated_user_auth_header = {"Authorization": f"Bearer {new_login.json()['access_token']}"}
    update_profile_resp = client.put("/api/v1/users/me", json={
        "full_name": "Alexander Kumar",
        "default_currency": "INR"
    }, headers=updated_user_auth_header)
    assert update_profile_resp.status_code == 200
    assert update_profile_resp.json()["full_name"] == "Alexander Kumar"
