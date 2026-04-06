export type HealthStatus =
  | "חיוני"
  | "מעקב"
  | "צמא"
  | "עומס חום"
  | "דישון"
  | "לא ודאי";

export interface TimelineEntry {
  date: string;
  label: string;
  note: string;
  tone?: "primary" | "secondary" | "tertiary";
}

export interface PlantRecord {
  id: string;
  planterId: string;
  positionIndex: number;
  positionLabel: string;
  nameHe: string;
  nameEn: string;
  species: string;
  status: HealthStatus;
  image: string;
  gallery: string[];
  lastWatered: string;
  aiSummary: string;
  observations: string[];
  issues: string[];
  recommendedAction: string;
  confidence: number;
  uncertainty: string;
  location: string;
  careProfile: {
    light: string;
    watering: string;
    heat: string;
    toxicity: string;
    notes: string[];
  };
  metrics: {
    temperatureC: number;
    soilMoisture: number;
    sunHours: number;
  };
  timeline: TimelineEntry[];
}

export interface PlanterRecord {
  id: string;
  title: string;
  location: string;
  exposure: string;
  summary: string;
  moistureLabel: string;
  nextWatering: string;
  aiNotes: string[];
  photo: string;
}

export interface ActivityLogRecord {
  id: string;
  date: string;
  title: string;
  summary: string;
  image: string;
  status: string;
  plantIds: string[];
}

export interface WateringEventRecord {
  id: string;
  date: string;
  title: string;
  details: string;
}

export interface PlantInspectionStep {
  id: string;
  title: string;
  note: string;
}

const photoA =
  "https://images.unsplash.com/photo-1466692476868-aef1dfb1e735?auto=format&fit=crop&w=1200&q=80";
const photoB =
  "https://images.unsplash.com/photo-1463154545680-d59320fd685d?auto=format&fit=crop&w=1200&q=80";
const photoC =
  "https://images.unsplash.com/photo-1465146344425-f00d5f5c8f07?auto=format&fit=crop&w=1200&q=80";
const photoD =
  "https://images.unsplash.com/photo-1501004318641-b39e6451bec6?auto=format&fit=crop&w=1200&q=80";
const photoE =
  "https://images.unsplash.com/photo-1459156212016-c812468e2115?auto=format&fit=crop&w=1200&q=80";
const photoF =
  "https://images.unsplash.com/photo-1483794344563-d27a8d18014e?auto=format&fit=crop&w=1200&q=80";
const photoG =
  "https://images.unsplash.com/photo-1464226184884-fa280b87c399?auto=format&fit=crop&w=1200&q=80";
const photoH =
  "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=1200&q=80";

export const balconyMeta = {
  title: "גינת המרפסת",
  subtitle: "תל אביב · חזית דרום · 4 אדניות + עץ פינתי",
  dimensions: "4.2m x 1.8m",
  cornerTree: "ברכיקיטון צפצפתי",
};

export const cornerTreeTarget = {
  id: "corner-tree",
  title: "עץ פינתי",
  subtitle: "ברכיקיטון צפצפתי",
  location: "פינת המרפסת",
};

export const planters: PlanterRecord[] = [
  {
    id: "1",
    title: "אדנית 1",
    location: "מעקה שמאלי",
    exposure: "שמש ישירה רוב היום",
    summary: "חרצית לבנה, כובע הנזיר, ירקה",
    moistureLabel: "מצע יבש חלקית",
    nextWatering: "היום בערב",
    aiNotes: [
      "החרצית דורשת השקיה עמוקה ומעקב אחרי התאוששות בשעות הערב.",
      "כובע הנזיר מגיב היטב אך זקוק להפחתת עומס חום בצהריים.",
    ],
    photo: photoC,
  },
  {
    id: "2",
    title: "אדנית 2",
    location: "שני משמאל",
    exposure: "שמש דרומית עם זרימת אוויר פתוחה",
    summary: "ירקה, הדס, מטפס סוזן שחורת עין",
    moistureLabel: "מאוזן",
    nextWatering: "מחר בבוקר",
    aiNotes: [
      "מטפס הסוזן מציג צמיחה מואצת ודורש תמיכה אנכית קלה.",
    ],
    photo: photoA,
  },
  {
    id: "3",
    title: "אדנית 3",
    location: "שני מימין",
    exposure: "חום מוחזר מהקיר בשעות אחה\"צ",
    summary: "דיכונדרה כסופה, הדס עצי, דיכונדרה ירוקה",
    moistureLabel: "לחות יציבה",
    nextWatering: "בעוד יומיים",
    aiNotes: [
      "ההדס המעוצב נמצא ביציבות טובה אך יפיק תועלת מגיזום אסתטי קל.",
    ],
    photo: photoD,
  },
  {
    id: "4",
    title: "אדנית 4",
    location: "מעקה ימני צמוד קיר",
    exposure: "שמש חזקה וחום כלוא",
    summary: "דיכונדרה כסופה, הדס + חרצית צבעונית, מטפס סוזן",
    moistureLabel: "יבש מהממוצע",
    nextWatering: "היום בבוקר",
    aiNotes: [
      "זוהתה ירידה בלחות המצע ביחס לשאר המרפסת, שווה לבדוק טפטוף.",
    ],
    photo: photoE,
  },
];

export const plants: PlantRecord[] = [
  {
    id: "white-chrysanthemum",
    planterId: "1",
    positionIndex: 1,
    positionLabel: "ימין",
    nameHe: "חרצית לבנה",
    nameEn: "White Chrysanthemum",
    species: "Chrysanthemum morifolium",
    status: "צמא",
    image: photoC,
    gallery: [photoC, photoG, photoB],
    lastWatered: "2026-04-05T18:10:00.000Z",
    aiSummary: "קיימת צניחה קלה בפריחה והמצע מתייבש מהר מהרגיל.",
    observations: [
      "פרחים חיצוניים סגורים מעט בשעות הצהריים",
      "קצוות עלים בהירים יותר מהשבוע שעבר",
    ],
    issues: ["עומס חום", "מחסור במים"],
    recommendedAction: "השקיה עמוקה הערב ובדיקה חוזרת מחר בבוקר.",
    confidence: 0.78,
    uncertainty: "לא ברור אם הדעיכה קשורה רק לחום או גם לתדירות השקיה נמוכה.",
    location: "אדנית 1 · עמדה ימנית",
    careProfile: {
      light: "אוהבת אור חזק אך עדיף סינון קל בשיא החום",
      watering: "לשמור על מצע לח באופן עקבי",
      heat: "רגישה לעומס חום מתמשך",
      toxicity: "רעילה לכלבים",
      notes: [
        "להימנע מהרטבת עלים בשעות החמות",
        "להסיר פריחה יבשה לעידוד לבלוב חדש",
      ],
    },
    metrics: {
      temperatureC: 29,
      soilMoisture: 34,
      sunHours: 8.2,
    },
    timeline: [
      {
        date: "2026-04-05",
        label: "סימני צמא",
        note: "ירידה קלה בגמישות הפריחה בשעות הצהריים.",
        tone: "tertiary",
      },
      {
        date: "2026-04-02",
        label: "פריחה יציבה",
        note: "לבלוב אחיד וגוון לבן נקי.",
        tone: "secondary",
      },
    ],
  },
  {
    id: "nasturtium",
    planterId: "1",
    positionIndex: 2,
    positionLabel: "מרכז",
    nameHe: "כובע הנזיר",
    nameEn: "Nasturtium",
    species: "Tropaeolum majus",
    status: "מעקב",
    image: photoG,
    gallery: [photoG, photoA, photoF],
    lastWatered: "2026-04-05T18:10:00.000Z",
    aiSummary: "צימוח עלים טוב, פריחה חלשה יחסית לחזית השמש.",
    observations: ["עלווה שופעת", "מעט פרחים פתוחים"],
    issues: ["נדרש מעקב על איזון דישון"],
    recommendedAction: "להימנע מדישון עודף ולבדוק צל חלקי בשעות אחה\"צ.",
    confidence: 0.64,
    uncertainty: "ייתכן שהשינוי נובע גם ממחזור פריחה טבעי.",
    location: "אדנית 1 · עמדה מרכזית",
    careProfile: {
      light: "שמש עד חצי צל",
      watering: "מצע מאוורר עם השקיה סדירה",
      heat: "רגיש לחשיפה דרומית קיצונית",
      toxicity: "לא רעיל",
      notes: ["פריחה נפגעת מדישון יתר", "לבדוק סימני חרקים על הצד התחתון של העלה"],
    },
    metrics: { temperatureC: 28, soilMoisture: 49, sunHours: 7.5 },
    timeline: [
      {
        date: "2026-04-04",
        label: "מעט פריחה",
        note: "העלים חזקים אך מספר הפרחים נמוך.",
        tone: "primary",
      },
    ],
  },
  {
    id: "spider-plant-1",
    planterId: "1",
    positionIndex: 3,
    positionLabel: "שמאל",
    nameHe: "ירקה",
    nameEn: "Spider Plant",
    species: "Chlorophytum comosum",
    status: "חיוני",
    image: photoB,
    gallery: [photoB, photoD, photoF],
    lastWatered: "2026-04-04T06:20:00.000Z",
    aiSummary: "עלווה צפופה ובריאה עם מעט קצוות חומים ישנים.",
    observations: ["לבלוב צעיר במרכז", "קצוות חומים מינימליים"],
    issues: [],
    recommendedAction: "להמשיך תדירות השקיה זהה ולשטוף מצע אחת לשבועיים.",
    confidence: 0.86,
    uncertainty: "קצוות חומים יכולים לנבוע גם ממליחות מים, לא רק מחום.",
    location: "אדנית 1 · עמדה שמאלית",
    careProfile: {
      light: "אור חזק לא ישיר",
      watering: "להשקות עד נגר כשהשכבה העליונה מתייבשת",
      heat: "עמידות בינונית",
      toxicity: "לא רעיל",
      notes: ["לבדוק מליחות מים אם הקצוות מחמירים"],
    },
    metrics: { temperatureC: 27, soilMoisture: 56, sunHours: 5.2 },
    timeline: [
      {
        date: "2026-04-03",
        label: "איזון טוב",
        note: "מבנה עלווה מלא ויציב.",
        tone: "secondary",
      },
    ],
  },
  {
    id: "spider-plant-2",
    planterId: "2",
    positionIndex: 1,
    positionLabel: "ימין",
    nameHe: "ירקה",
    nameEn: "Spider Plant",
    species: "Chlorophytum comosum",
    status: "חיוני",
    image: photoB,
    gallery: [photoB, photoF, photoA],
    lastWatered: "2026-04-04T06:20:00.000Z",
    aiSummary: "הירקה מתמודדת היטב עם התנאים הדרומיים.",
    observations: ["קצוות נקיים", "אין הצהבה"],
    issues: [],
    recommendedAction: "לשמור על סבב השקיה עמוק כל יומיים-שלושה.",
    confidence: 0.84,
    uncertainty: "אין כרגע סימן ברור לבעיה.",
    location: "אדנית 2 · עמדה ימנית",
    careProfile: {
      light: "אור מפוזר",
      watering: "כש-2 ס\"מ עליונים יבשים",
      heat: "עמידות טובה יחסית",
      toxicity: "לא רעיל",
      notes: ["מתאים לתנאי מעבר בין שמש לצל"],
    },
    metrics: { temperatureC: 27, soilMoisture: 58, sunHours: 5.4 },
    timeline: [
      {
        date: "2026-04-01",
        label: "עלווה נקייה",
        note: "תגובה טובה לשטיפה קודמת של המצע.",
        tone: "secondary",
      },
    ],
  },
  {
    id: "myrtle",
    planterId: "2",
    positionIndex: 2,
    positionLabel: "מרכז",
    nameHe: "הדס",
    nameEn: "Myrtle",
    species: "Myrtus communis",
    status: "חיוני",
    image: photoD,
    gallery: [photoD, photoE, photoA],
    lastWatered: "2026-04-04T18:00:00.000Z",
    aiSummary: "מבנה צפוף ובריא, מוכן לגיזום עיצובי קל.",
    observations: ["צימוח חדש בקצוות", "עלים מבריקים"],
    issues: [],
    recommendedAction: "גיזום קל של שלוחות חדשות ושמירה על לחות יציבה.",
    confidence: 0.89,
    uncertainty: "אין חוסר ודאות משמעותי כרגע.",
    location: "אדנית 2 · עמדה מרכזית",
    careProfile: {
      light: "שמש מלאה עד חצי צל",
      watering: "מצע לח אך לא בוצי",
      heat: "עמידות טובה",
      toxicity: "לא רעיל",
      notes: ["מעולה לעיצוב צפוף", "להשקות עמוק בימי שרב"],
    },
    metrics: { temperatureC: 28, soilMoisture: 61, sunHours: 8.1 },
    timeline: [
      {
        date: "2026-04-02",
        label: "לבלוב יציב",
        note: "תגובה חיובית להשקיה עמוקה.",
        tone: "secondary",
      },
    ],
  },
  {
    id: "black-eyed-susan-1",
    planterId: "2",
    positionIndex: 3,
    positionLabel: "שמאל",
    nameHe: "סוזי שחורת העין",
    nameEn: "Black-Eyed Susan Vine",
    species: "Thunbergia alata",
    status: "דישון",
    image: photoA,
    gallery: [photoA, photoE, photoG],
    lastWatered: "2026-04-05T06:10:00.000Z",
    aiSummary: "צימוח מהיר מאוד, ניכר מחסור קל בהזנה עקב עומס פריחה.",
    observations: ["שלוחות חדשות ארוכות", "פריחה מתונה"],
    issues: ["נדרש דישון עדין", "תמיכה אנכית"],
    recommendedAction: "להוסיף תמיכה וקומפוסט נוזלי מדולל.",
    confidence: 0.72,
    uncertainty: "לא בטוח אם האטת הפריחה זמנית או קשורה רק להזנה.",
    location: "אדנית 2 · עמדה שמאלית",
    careProfile: {
      light: "שמש מלאה",
      watering: "לשמור על לחות יציבה בקיץ",
      heat: "עמידות בינונית",
      toxicity: "לא ידוע כבעייתי",
      notes: ["לנטר הצללה על צמחים סמוכים"],
    },
    metrics: { temperatureC: 29, soilMoisture: 51, sunHours: 8.7 },
    timeline: [
      {
        date: "2026-04-05",
        label: "צימוח מואץ",
        note: "הצמח מתחיל להשתלט על חזית האדנית.",
        tone: "primary",
      },
    ],
  },
  {
    id: "silver-dichondra",
    planterId: "3",
    positionIndex: 1,
    positionLabel: "ימין",
    nameHe: "דיכונדרה כסופה",
    nameEn: "Silver Dichondra",
    species: "Dichondra argentea",
    status: "חיוני",
    image: photoF,
    gallery: [photoF, photoD, photoB],
    lastWatered: "2026-04-04T06:10:00.000Z",
    aiSummary: "נפילה אלגנטית ויציבה, ללא אזורי התייבשות בולטים.",
    observations: ["זרימה אחידה של שלוחות", "צבע כסוף עקבי"],
    issues: [],
    recommendedAction: "לשמור על השקיה עמוקה אך לא יומית.",
    confidence: 0.9,
    uncertainty: "אין כרגע.",
    location: "אדנית 3 · עמדה ימנית",
    careProfile: {
      light: "שמש מלאה",
      watering: "מרווחים בינוניים",
      heat: "עמידות טובה",
      toxicity: "לא רעיל",
      notes: ["להסיר קצוות כבדים אם מתחיל צפיפות יתר"],
    },
    metrics: { temperatureC: 28, soilMoisture: 54, sunHours: 8.5 },
    timeline: [
      {
        date: "2026-04-03",
        label: "בריאות יציבה",
        note: "נשפך יפה מעל שפת האדנית.",
        tone: "secondary",
      },
    ],
  },
  {
    id: "tree-form-myrtle",
    planterId: "3",
    positionIndex: 2,
    positionLabel: "מרכז",
    nameHe: "הדס מעוצב",
    nameEn: "Tree-form Myrtle",
    species: "Myrtus communis",
    status: "חיוני",
    image: photoD,
    gallery: [photoD, photoE, photoB],
    lastWatered: "2026-04-04T18:00:00.000Z",
    aiSummary: "העיצוב נשמר, העלווה מלאה ומדויקת.",
    observations: ["מבנה כדורי יציב", "ליבה מאווררת"],
    issues: [],
    recommendedAction: "גיזום עיצובי עדין לקראת סוף השבוע.",
    confidence: 0.91,
    uncertainty: "אין כרגע.",
    location: "אדנית 3 · עמדה מרכזית",
    careProfile: {
      light: "שמש מלאה",
      watering: "לחות יציבה עד בינונית",
      heat: "עמידות טובה",
      toxicity: "לא רעיל",
      notes: ["להקפיד על אוורור פנימי לאחר גיזום"],
    },
    metrics: { temperatureC: 28, soilMoisture: 63, sunHours: 8.1 },
    timeline: [
      {
        date: "2026-04-04",
        label: "גיזום עיצוב",
        note: "שמירה על צורה כדורית והסרת ענפים יבשים פנימיים.",
        tone: "tertiary",
      },
      {
        date: "2026-04-01",
        label: "דישון עונתי",
        note: "חיזוק לבלוב לקראת האביב.",
        tone: "secondary",
      },
    ],
  },
  {
    id: "green-dichondra",
    planterId: "3",
    positionIndex: 3,
    positionLabel: "שמאל",
    nameHe: "דיכונדרה ירוקה",
    nameEn: "Green Dichondra",
    species: "Dichondra repens",
    status: "מעקב",
    image: photoF,
    gallery: [photoF, photoA, photoD],
    lastWatered: "2026-04-04T06:10:00.000Z",
    aiSummary: "קיימת צפיפות קלה במרכז ולכן חשוב להמשיך מעקב על אוורור.",
    observations: ["מרקם עשיר", "צפיפות גבוהה סמוך לשפה"],
    issues: ["נדרש דילול קל בהמשך"],
    recommendedAction: "לפתוח קלות את המרכז ולהשאיר זרימה חופשית של אוויר.",
    confidence: 0.7,
    uncertainty: "ייתכן שאין צורך בפעולה מיידית אם החום ירד.",
    location: "אדנית 3 · עמדה שמאלית",
    careProfile: {
      light: "שמש עד חצי צל",
      watering: "להימנע מהצפה ממושכת",
      heat: "בינונית",
      toxicity: "לא רעיל",
      notes: ["לעקוב אחרי צפיפות יתר"],
    },
    metrics: { temperatureC: 27, soilMoisture: 59, sunHours: 7.2 },
    timeline: [
      {
        date: "2026-04-03",
        label: "צפיפות קלה",
        note: "המרכז מתעבה מהר.",
        tone: "primary",
      },
    ],
  },
  {
    id: "silver-dichondra-2",
    planterId: "4",
    positionIndex: 1,
    positionLabel: "ימין",
    nameHe: "דיכונדרה כסופה",
    nameEn: "Silver Dichondra",
    species: "Dichondra argentea",
    status: "מעקב",
    image: photoF,
    gallery: [photoF, photoB, photoE],
    lastWatered: "2026-04-04T06:10:00.000Z",
    aiSummary: "חזית האדנית הימנית מתייבשת מהר יותר מבשאר המרפסת.",
    observations: ["כמה קצוות דקים התייבשו", "צבע כסוף עדיין יציב"],
    issues: ["בדיקת טפטוף", "חום כלוא"],
    recommendedAction: "להגדיל מעט משך השקיה בקו הימני.",
    confidence: 0.74,
    uncertainty: "ייתכן שחלק מהשינוי נובע מרוח חמה ולא רק ממחסור מים.",
    location: "אדנית 4 · עמדה ימנית",
    careProfile: {
      light: "שמש מלאה",
      watering: "בינונית",
      heat: "עמידות טובה אך קצה קיר מחמיר אידוי",
      toxicity: "לא רעיל",
      notes: ["לנטר קו קצה יבש"],
    },
    metrics: { temperatureC: 30, soilMoisture: 42, sunHours: 8.8 },
    timeline: [
      {
        date: "2026-04-05",
        label: "ירידת לחות",
        note: "החזית הימנית מתייבשת לפני כל שאר האדניות.",
        tone: "primary",
      },
    ],
  },
  {
    id: "colorful-chrysanthemum-myrtle",
    planterId: "4",
    positionIndex: 2,
    positionLabel: "מרכז",
    nameHe: "הדס + חרצית צבעונית",
    nameEn: "Myrtle + Chrysanthemum",
    species: "Mixed planter",
    status: "עומס חום",
    image: photoE,
    gallery: [photoE, photoC, photoA],
    lastWatered: "2026-04-05T18:10:00.000Z",
    aiSummary: "הצבע נשמר אבל ניכרת עייפות קלה בפריחה בשעות החמות.",
    observations: ["פריחה מעט כפופה אחר הצהריים", "הדס שומר על נפח"],
    issues: ["עומס חום מקומי"],
    recommendedAction: "השקיה מוקדמת בבוקר וצילום נוסף לקראת ערב להשוואה.",
    confidence: 0.76,
    uncertainty: "צריך לוודא התאוששות מלאה עד הערב לפני הסקת מסקנה חזקה יותר.",
    location: "אדנית 4 · עמדה מרכזית",
    careProfile: {
      light: "שמש מלאה",
      watering: "לח עקבי",
      heat: "רגיש בגלל שילוב פריחה וקיר חם",
      toxicity: "החרצית רעילה לכלבים",
      notes: ["לבדוק האם הכפיפות נמשכת גם בערב"],
    },
    metrics: { temperatureC: 31, soilMoisture: 39, sunHours: 8.9 },
    timeline: [
      {
        date: "2026-04-05",
        label: "עייפות צהריים",
        note: "הפריחה נופלת מעט בשעות החמות.",
        tone: "tertiary",
      },
    ],
  },
  {
    id: "black-eyed-susan-2",
    planterId: "4",
    positionIndex: 3,
    positionLabel: "שמאל",
    nameHe: "סוזי שחורת העין",
    nameEn: "Black-Eyed Susan Vine",
    species: "Thunbergia alata",
    status: "חיוני",
    image: photoA,
    gallery: [photoA, photoG, photoE],
    lastWatered: "2026-04-05T06:10:00.000Z",
    aiSummary: "מטפס חזק עם קצב עלייה טוב וללא סימני עקה משמעותיים.",
    observations: ["קצוות חדשים בהירים", "אחיזה טובה בתמיכה"],
    issues: [],
    recommendedAction: "להמשיך הדרכה על התמיכה ולגזום רק שלוחות מפריעות.",
    confidence: 0.83,
    uncertainty: "אין כרגע.",
    location: "אדנית 4 · עמדה שמאלית",
    careProfile: {
      light: "שמש מלאה",
      watering: "סדירה",
      heat: "בינונית",
      toxicity: "לא ידוע כבעייתי",
      notes: ["להרחיק מהחרצית כדי לא ליצור צפיפות יתר"],
    },
    metrics: { temperatureC: 29, soilMoisture: 47, sunHours: 8.6 },
    timeline: [
      {
        date: "2026-04-04",
        label: "המשך טיפוס",
        note: "נראה קליטה טובה לתמיכה החדשה.",
        tone: "secondary",
      },
    ],
  },
  {
    id: "corner-tree",
    planterId: "tree",
    positionIndex: 1,
    positionLabel: "פינה",
    nameHe: "ברכיקיטון",
    nameEn: "Brachychiton",
    species: "Brachychiton populneus",
    status: "חיוני",
    image: photoH,
    gallery: [photoH, photoD, photoA],
    lastWatered: "2026-04-03T06:00:00.000Z",
    aiSummary: "העץ הפינתי יציב, עם עלווה אחידה וללא סימני עקה משמעותיים.",
    observations: ["כתר פתוח ומאוורר", "ללא נשירת עלים חריגה"],
    issues: [],
    recommendedAction: "להמשיך צילום רחב אחת לכמה ימים ולבדוק שינויים בגובה העלווה.",
    confidence: 0.88,
    uncertainty: "כרגע אין צורך בשאלות המשך אם הצילום כולל את כל הכתר.",
    location: "עץ פינתי · פינת המרפסת",
    careProfile: {
      light: "שמש מלאה",
      watering: "השקיה עמוקה אך פחות תכופה מצמחי האדניות",
      heat: "עמיד יחסית לחום",
      toxicity: "לא ידוע כבעייתי",
      notes: ["עדיף צילום רחב שכולל את כל הכתר", "לבדוק גזע ואזורים מוצלים אם יש שינוי צבע"],
    },
    metrics: { temperatureC: 30, soilMoisture: 46, sunHours: 8.9 },
    timeline: [
      {
        date: "2026-04-03",
        label: "מעקב כללי",
        note: "גובה הכתר נשמר ואזור הגזע נראה נקי.",
        tone: "secondary",
      },
    ],
  },
];

export const logs: ActivityLogRecord[] = [
  {
    id: "log-2026-04-06",
    date: "2026-04-06T07:20:00.000Z",
    title: "בדיקת בוקר וצילום חזית דרומית",
    summary: "נוספו 4 תמונות, החרצית הלבנה סומנה למעקב והוזן ניתוח AI חדש.",
    image: photoE,
    status: "AI ממתין לשאלת המשך",
    plantIds: ["white-chrysanthemum", "colorful-chrysanthemum-myrtle"],
  },
  {
    id: "log-2026-04-05",
    date: "2026-04-05T18:10:00.000Z",
    title: "השקיה עמוקה לכל המרפסת",
    summary: "השקיה ידנית עד נגר לכל ארבע האדניות.",
    image: photoA,
    status: "הושלם",
    plantIds: ["white-chrysanthemum", "tree-form-myrtle"],
  },
  {
    id: "log-2026-04-03",
    date: "2026-04-03T06:45:00.000Z",
    title: "צילום השוואתי לאדנית 3",
    summary: "תיעוד צימוח חדש בהדס המעוצב ובדיכונדרה הירוקה.",
    image: photoD,
    status: "הושלם",
    plantIds: ["tree-form-myrtle", "green-dichondra"],
  },
];

export const wateringEvents: WateringEventRecord[] = [
  {
    id: "water-1",
    date: "2026-04-05T18:00:00.000Z",
    title: "השקיה ידנית - כל המרפסת",
    details: "עד נגר, עם דגש על אדנית 4",
  },
  {
    id: "water-2",
    date: "2026-04-04T06:00:00.000Z",
    title: "השקיה אוטומטית",
    details: "12 דקות לקו הדרומי",
  },
  {
    id: "water-3",
    date: "2026-04-02T18:15:00.000Z",
    title: "השקיה משלימה לאדנית 1",
    details: "תוספת חצי ליטר לחרצית ולכובע הנזיר",
  },
];

export const aiHighlights = [
  "זוהתה צמיחה מואצת במטפס סוזן באדנית 2. מומלץ להוסיף תמיכה או לגזום שלוחות שמצלות על ההדס.",
  "אדנית 4 יבשה מהממוצע ביחס לשאר המערכת. כדאי לבדוק ספיקת טפטוף ולהוסיף צילום ערב.",
  "ההדס המעוצב באדנית 3 יציב ומוכן לגיזום עיצובי קל לקראת סוף השבוע.",
];

export const galleryHighlights = [
  { id: "gallery-1", title: "חרצית לבנה", image: photoC },
  { id: "gallery-2", title: "סוזן באדנית 2", image: photoA },
  { id: "gallery-3", title: "הדס מעוצב", image: photoD },
];

export const userProfile = {
  name: "איתי לבנון",
  role: "מעצב גנים",
  email: "itai.l@horticulture.studio",
};

export function getPlanterById(planterId: string) {
  return planters.find((planter) => planter.id === planterId);
}

export function getPlantById(plantId: string) {
  return plants.find((plant) => plant.id === plantId);
}

export function getPlantsByPlanter(planterId: string) {
  return plants
    .filter((plant) => plant.planterId === planterId)
    .sort((left, right) => left.positionIndex - right.positionIndex);
}

export const attentionPlants = plants.filter((plant) =>
  ["צמא", "עומס חום", "דישון", "מעקב"].includes(plant.status),
);

const planterStatusPriority: Record<HealthStatus, number> = {
  "עומס חום": 0,
  צמא: 1,
  "לא ודאי": 2,
  דישון: 3,
  מעקב: 4,
  חיוני: 5,
};

export function getPlanterStatus(planterId: string): HealthStatus {
  const planterPlants = getPlantsByPlanter(planterId);

  return (
    planterPlants
      .slice()
      .sort((left, right) => planterStatusPriority[left.status] - planterStatusPriority[right.status])[0]
      ?.status ?? "מעקב"
  );
}

export function getPlantInspectionSteps(plant: PlantRecord): PlantInspectionStep[] {
  const firstShot =
    plant.planterId === "tree"
      ? "צלם עכשיו את כל הכתר והגזע במסגרת אחת."
      : `צלם עכשיו את כל ${plant.nameHe} וגם את בסיס האדנית.`;

  const detailShot = plant.issues.length > 0
    ? `אם רואים סימן של ${plant.issues[0]}, הוסף גם צילום קרוב של האזור עצמו.`
    : "אם יש אזור שנראה שונה מהרגיל, הוסף גם צילום קרוב ונקי של אותו אזור.";

  const questionByStatus: Record<HealthStatus, string> = {
    חיוני: "האם זה צילום מעקב שגרתי או שיש אזור מסוים שתרצה שאבדוק?",
    מעקב: "האם המראה הזה חדש ביחס לצילום הקודם או שזה נראה כך כבר כמה ימים?",
    צמא: "האם הצמח מתאושש בערב או שהנפילה נשארת גם אחרי שהחום יורד?",
    "עומס חום": "האם הסימן מופיע רק בשעות הצהריים או נשאר קבוע גם בבוקר ובערב?",
    דישון: "האם היה דישון, החלפת מים, או שינוי מצע בימים האחרונים?",
    "לא ודאי": "איזה חלק בצמח נראה לך חריג במיוחד כדי שאדע על מה להתמקד?",
  };

  return [
    { id: "photo", title: "בקשת צילום", note: firstShot },
    { id: "detail", title: "צילום נוסף אם חסר", note: detailShot },
    { id: "question", title: "שאלת אימות אפשרית", note: questionByStatus[plant.status] },
  ];
}
