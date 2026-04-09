from app.services.analysis_signals import has_request_better_photo_signal


def test_has_request_better_photo_signal_returns_true_for_reason_code():
    assert has_request_better_photo_signal(
        [
            {
                "question": "צלם זווית נוספת",
                "reason": "request_better_photo",
                "options": [],
            }
        ]
    )


def test_has_request_better_photo_signal_returns_false_without_reason_code():
    assert not has_request_better_photo_signal(
        [
            {
                "question": "האם השקית היום?",
                "reason": "אימות השקיה",
                "options": ["כן", "לא"],
            }
        ]
    )


def test_has_request_better_photo_signal_ignores_non_dict_items():
    assert not has_request_better_photo_signal(["האם השקית היום?"])
