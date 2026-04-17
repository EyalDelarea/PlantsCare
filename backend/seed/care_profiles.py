from __future__ import annotations

from dataclasses import dataclass

CARE_PROFILE_SOURCE_VERSION = "source-of-truth-loader-1"


@dataclass(frozen=True, slots=True)
class CareProfileTemplate:
    species: str
    light: str | None
    watering: str | None
    heat: str | None
    toxicity: str | None
    notes: tuple[str, ...] = ()
    followup_question_templates: dict[str, list[str]] | None = None
    source_version: str = CARE_PROFILE_SOURCE_VERSION


CARE_PROFILE_LIBRARY = {
    template.species: template
    for template in (
        CareProfileTemplate(
            species="Chrysanthemum morifolium",
            light="אור חזק אך מסונן",
            watering="מצע לח באופן עקבי",
            heat="רגישה לעומס חום",
            toxicity="רעילה לכלבים",
            notes=(
                "להימנע מהרטבת עלים בשעות החמות",
                "להסיר פריחה יבשה לעידוד לבלוב חדש",
            ),
            followup_question_templates={
                "wilting": [
                    "האם הצמח קיבל השקיה לאחרונה ומצע הגידול לח?",
                    "האם הצמח חשוף לשמש ישירה ביותר מ-6 שעות ביום?",
                ],
                "yellowing": [
                    "האם הצהבה מתחילה מהעלים הישנים (תחתון) או החדשים (עליון)?",
                    "האם ביצעת דישון לאחרונה?",
                ],
                "pests": [
                    "האם אתה רואה נקודות, קורים דקים או חרקים קטנים על הצד התחתון של העלה?",
                ],
                "general": [
                    "האם יש שינוי ניכר מאז הצילום האחרון?",
                    "האם בוצעה השקיה בשבוע האחרון?",
                ],
            },
        ),
        CareProfileTemplate(
            species="Tropaeolum majus",
            light="שמש עד חצי צל",
            watering="מצע מאוורר עם השקיה סדירה",
            heat="רגיש לחשיפה דרומית קיצונית",
            toxicity="לא רעיל",
            notes=(
                "פריחה נפגעת מדישון יתר",
                "לבדוק סימני חרקים על הצד התחתון של העלה",
            ),
            followup_question_templates={
                "wilting": [
                    "האם הצמח חשוף לשמש חזקה מעל 8 שעות?",
                    "מתי בוצעה ההשקיה האחרונה?",
                ],
                "yellowing": [
                    "האם הדישון האחרון היה עשיר בחנקן?",
                    "האם הצהבה מלווה ברקבון בבסיס הגבעול?",
                ],
                "pests": [
                    "האם אתה מבחין בכינים (aphids) על הצמח — במיוחד בקצות הגבעולים הצעירים?",
                ],
                "general": [
                    "האם הפריחה נעצרה לאחרונה?",
                    "האם בוצעה השקיה בשבוע האחרון?",
                ],
            },
        ),
        CareProfileTemplate(
            species="Chlorophytum comosum",
            light="אור חזק לא ישיר",
            watering="להשקות עד נגר כשהשכבה העליונה מתייבשת",
            heat="עמידות בינונית",
            toxicity="לא רעיל",
            notes=("לבדוק מליחות מים אם הקצוות מחמירים",),
            followup_question_templates={
                "tip_burn": [
                    "האם קצות העלים חומים רק בקצה הדק ביותר, או לאורך שוליים רחבים יותר?",
                    "האם אתה משתמש במי ברז עם כלור גבוה?",
                ],
                "yellowing": [
                    "האם ההצהבה מתחילה בעלים ישנים (תחתון) או עלים חדשים?",
                    "מתי בוצעה השקיה אחרונה?",
                ],
                "pale_leaves": [
                    "האם הצמח קיבל מספיק אור עקיף?",
                    "האם הצמח צפוף מאוד ועלים מוסתרים?",
                ],
                "general": [
                    "האם יש שינוי ניכר מאז הצילום האחרון?",
                    "האם בוצעה השקיה בשבוע האחרון?",
                ],
            },
        ),
        CareProfileTemplate(
            species="Myrtus communis",
            light="שמש מלאה עד חצי צל",
            watering="מצע לח אך לא בוצי",
            heat="עמידות טובה",
            toxicity="לא רעיל",
            notes=("מעולה לעיצוב צפוף", "להשקות עמוק בימי שרב"),
            followup_question_templates={
                "wilting": [
                    "האם הצמח היה חשוף לחום קיצוני ללא השקיה עמוקה?",
                    "האם המצע יבש לחלוטין עד לשכבה של 5 ס\"מ?",
                ],
                "yellowing": [
                    "האם ההצהבה אחידה או מנוקדת?",
                    "האם הצמח עומד בקרבת קיר חם?",
                ],
                "general": [
                    "האם יש שינוי ניכר מאז הצילום האחרון?",
                    "האם בוצעה השקיה בשבוע האחרון?",
                ],
            },
        ),
        CareProfileTemplate(
            species="Thunbergia alata",
            light="שמש מלאה",
            watering="לשמור על לחות יציבה בקיץ",
            heat="עמידות בינונית",
            toxicity="לא ידוע כבעייתי",
            notes=("לנטר הצללה על צמחים סמוכים",),
            followup_question_templates={
                "wilting": [
                    "האם הצמח חשוף לשמש ישירה בשעות 12–15?",
                    "האם המצע לח, יבש, או בוצי?",
                ],
                "yellowing": [
                    "האם העלים הצהובים בתחתית הצמח (טבעי) או בכל המקום?",
                ],
                "growth_stop": [
                    "האם הצמח מטפס על תמיכה, או שהגבעולים תלויים?",
                ],
                "general": [
                    "האם יש שינוי ניכר מאז הצילום האחרון?",
                    "האם בוצעה השקיה בשבוע האחרון?",
                ],
            },
        ),
        CareProfileTemplate(
            species="Dichondra argentea",
            light="שמש מלאה",
            watering="מרווחים בינוניים",
            heat="עמידות טובה",
            toxicity="לא רעיל",
            notes=("להסיר קצוות כבדים אם מתחיל צפיפות יתר",),
            followup_question_templates={
                "wilting": [
                    "האם הצמח אינו מקבל מספיק אור שמש ישיר?",
                    "מתי בוצעה השקיה אחרונה?",
                ],
                "overcrowding": [
                    "האם הקצוות החיצוניים כבדים ותלויים מעל שפת האדנית?",
                ],
                "general": [
                    "האם יש שינוי ניכר מאז הצילום האחרון?",
                    "האם בוצעה השקיה בשבוע האחרון?",
                ],
            },
        ),
        CareProfileTemplate(
            species="Dichondra repens",
            light="שמש עד חצי צל",
            watering="להימנע מהצפה ממושכת",
            heat="בינונית",
            toxicity="לא רעיל",
            notes=("לעקוב אחרי צפיפות יתר",),
            followup_question_templates={
                "yellowing": [
                    "האם המצע לח מדי לאחרונה?",
                    "האם הצמח חשוף לאור מספיק?",
                ],
                "overcrowding": [
                    "האם יש צפיפות יתר שמונעת אוורור?",
                ],
                "general": [
                    "האם יש שינוי ניכר מאז הצילום האחרון?",
                    "האם בוצעה השקיה בשבוע האחרון?",
                ],
            },
        ),
        CareProfileTemplate(
            species="Brachychiton populneus",
            light="שמש מלאה",
            watering="השקיה עמוקה אך פחות תכופה",
            heat="עמיד יחסית לחום",
            toxicity="לא ידוע כבעייתי",
            notes=(
                "עדיף צילום רחב שכולל את כל הכתר",
                "לבדוק גזע ואזורים מוצלים אם יש שינוי צבע",
            ),
            followup_question_templates={
                "wilting": [
                    "האם ביצעת השקיה לאחרונה? אם כן, האם בדקת שהניקוז תקין לפני ההשקיה?",
                    "האם יש עצירת מים ניכרת בבסיס הגזע?",
                ],
                "yellowing": [
                    "האם ההצהבה מלווה בבסיס גזע רטוב או מכהה?",
                    "האם הצמח הושקה לאחרונה בכמות גדולה?",
                ],
                "general": [
                    "האם בוצעה השקיה בשבוע האחרון? אם כן — האם הניקוז תקין?",
                    "האם יש שינוי ניכר בעלווה מאז הצילום האחרון?",
                ],
            },
        ),
    )
}
