from __future__ import annotations


DEFAULT_ANALYSIS_ERROR_MESSAGE = "בדיקת ה-AI נכשלה. אפשר לנסות שוב בעוד רגע."


def simplify_analysis_error(raw_error: str | None) -> str | None:
    if not raw_error:
        return None

    normalized = raw_error.strip().lower()
    if not normalized:
        return None

    if "api key" in normalized or "requires an api key" in normalized:
        return "בדיקת ה-AI לא הושלמה כי חסרה הגדרה של ספק ה-AI."

    if "timeout" in normalized or "timed out" in normalized:
        return "בדיקת ה-AI נתקעה בגלל timeout. אפשר לנסות שוב."

    if "connection" in normalized or "connect" in normalized:
        return "מנוע ה-AI לא זמין כרגע. אפשר לנסות שוב בעוד רגע."

    if "ollama" in normalized and "not running" in normalized:
        return "מנוע ה-AI לא זמין כרגע. אפשר לנסות שוב בעוד רגע."

    return DEFAULT_ANALYSIS_ERROR_MESSAGE
