from app.llm.ollama import OllamaAdapter
import httpx


def test_ollama_uses_long_read_timeout(monkeypatch):
    captured = {}

    class FakeClient:
        def __init__(self, **kwargs):
            captured.update(kwargs)

        def __enter__(self): return self
        def __exit__(self, *a): pass

        def post(self, url, **kwargs):
            captured["post_timeout"] = kwargs.get("timeout")
            raise httpx.ConnectError("not running")

    monkeypatch.setattr("app.llm.ollama.httpx.Client", FakeClient)

    adapter = OllamaAdapter(base_url="http://localhost:11434", model="test")
    try:
        from app.llm.base import AnalysisRequest
        adapter.analyze(AnalysisRequest(plant_slug="x", prompt="test", image_urls=[]))
    except RuntimeError:
        pass

    timeout = captured.get("timeout")
    assert timeout is not None
    read = timeout.read if hasattr(timeout, "read") else timeout
    assert read >= 600, f"Expected read timeout >= 600s for local model, got {read}"
