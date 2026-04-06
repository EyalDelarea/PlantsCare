from app.config import settings

def test_settings_loads():
    assert settings.database_url is not None
    assert settings.secret_key is not None
