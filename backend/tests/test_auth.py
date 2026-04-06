from app.models import User
from app.security import get_password_hash


def create_user(db, username="tester", password="secret-password"):
    user = User(username=username, hashed_password=get_password_hash(password))
    db.add(user)
    db.flush()
    return user


def test_login_returns_bearer_token_and_me(client, db):
    user = create_user(db)

    response = client.post(
        "/api/auth/login",
        json={"username": user.username, "password": "secret-password"},
    )

    assert response.status_code == 200
    body = response.json()
    assert body["token_type"] == "bearer"
    assert body["access_token"]

    me_response = client.get(
        "/api/me",
        headers={"Authorization": f"Bearer {body['access_token']}"},
    )

    assert me_response.status_code == 200
    me_body = me_response.json()
    assert me_body["username"] == user.username
    assert me_body["id"] == user.id


def test_login_rejects_invalid_password(client, db):
    user = create_user(db)

    response = client.post(
        "/api/auth/login",
        json={"username": user.username, "password": "wrong-password"},
    )

    assert response.status_code == 401
    assert response.json()["detail"] == "Incorrect username or password"


def test_me_requires_bearer_token(client):
    response = client.get("/api/me")

    assert response.status_code == 401
