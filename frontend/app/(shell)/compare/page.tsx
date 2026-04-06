import { CompareSlider } from "@/components/compare/compare-slider";
import { ReadState } from "@/components/read-state";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { balconyApi } from "@/lib/api";

export default async function ComparePage({
  searchParams,
}: {
  searchParams?: { plant?: string; slug?: string };
}) {
  const selectedSlug = searchParams?.plant ?? searchParams?.slug;

  try {
    const fallbackPlants = selectedSlug ? [] : await balconyApi.getPlants();
    const slug = selectedSlug ?? fallbackPlants[0]?.slug;

    if (!slug) {
      return (
        <ReadState
          title="אין כרגע צמח להשוואה"
          description="ברגע שיהיו צמחים זמינים נוכל לפתוח כאן השוואה ויזואלית."
        />
      );
    }

    const plant = await balconyApi.getPlant(slug);
    const images = plant.gallery.length > 0 ? plant.gallery : plant.image ? [plant.image] : [];

    if (images.length === 0) {
      return (
        <ReadState
          title="אין עדיין תמונות להשוואה"
          description="הצמח נטען מהשרת, אבל עדיין לא נשמרו עבורו תמונות זמינות."
          actions={
            <Button href={`/plants/${plant.slug}`}>
              <Icon name="arrow_forward" />
              חזור לפרטי הצמח
            </Button>
          }
        />
      );
    }

    const after = images[0];
    const before = images[1] ?? images[0];

    return (
      <div className="space-y-8">
        <section className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.28em] text-primary">
              Visual Compare
            </p>
            <h1 className="mt-3 font-headline text-4xl font-extrabold tracking-tight md:text-5xl">
              השוואה ויזואלית
            </h1>
            <p className="mt-3 max-w-3xl text-lg text-on-surface-muted">
              {plant.name_he} · {plant.location}
            </p>
          </div>
          <Button href={`/plants/${plant.slug}`} variant="secondary">
            <Icon name="arrow_forward" />
            חזור לפרטי הצמח
          </Button>
        </section>

        <div className="grid gap-8 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-8">
            <CompareSlider
              after={after}
              afterLabel="הצילום הנוכחי"
              before={before}
              beforeLabel="הצילום הקודם"
            />

            <div className="no-scrollbar flex gap-4 overflow-x-auto pb-2">
              {images.map((image, index) => (
                <div
                  key={`${image}-${index}`}
                  className="min-w-[144px] overflow-hidden rounded-[1.4rem] bg-surface-low shadow-paper"
                >
                  <img
                    alt={`${plant.name_he} ${index + 1}`}
                    className="aspect-square w-[144px] object-cover"
                    src={image}
                  />
                  <div className="p-3">
                    <p className="text-sm font-semibold">
                      {index === 0 ? "נוכחי" : index === 1 ? "קודם" : "עוד קודם"}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-8 lg:col-span-4">
            <section className="rounded-[2rem] border border-tertiary/20 bg-tertiary/10 p-6 shadow-paper backdrop-blur">
              <div className="flex items-center gap-3">
                <Icon className="text-tertiary" filled name="auto_awesome" />
                <h2 className="font-headline text-2xl font-extrabold text-caution">
                  ניתוח שינויים
                </h2>
              </div>
              <div className="mt-5 space-y-4">
                <p className="leading-7 text-on-surface">
                  ההשוואה משתמשת בגלריה שחוזרת כרגע מה-backend עבור הצמח הזה.
                </p>
                <ul className="space-y-2 text-sm text-on-surface-muted">
                  <li className="flex gap-3">
                    <span className="mt-2 h-1.5 w-1.5 rounded-full bg-secondary" />
                    תמונה נוכחית מוצגת מימין
                  </li>
                  <li className="flex gap-3">
                    <span className="mt-2 h-1.5 w-1.5 rounded-full bg-secondary" />
                    תמונה קודמת מוצגת משמאל
                  </li>
                  <li className="flex gap-3">
                    <span className="mt-2 h-1.5 w-1.5 rounded-full bg-primary" />
                    אם יש רק תמונה אחת, שתי הפאנלות יציגו אותה
                  </li>
                </ul>
              </div>
            </section>

            <section className="rounded-[2rem] bg-surface-low p-6 shadow-paper">
              <h2 className="font-headline text-2xl font-extrabold">נקודות בדיקה</h2>
              <div className="mt-5 space-y-3">
                {[
                  "צלם שוב רק אם יש שינוי חדש לעומת התמונה הנוכחית",
                  "בדוק שהצילום הבא שומר על אותה זווית",
                  "השתמש בהשוואה רק עבור אותו צמח, לא בין צמחים שונים",
                ].map((item) => (
                  <div key={item} className="rounded-[1.4rem] bg-surface-plain p-4 text-sm font-semibold">
                    {item}
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      </div>
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "לא הצלחנו לפתוח את מסך ההשוואה.";

    return (
      <ReadState
        title="לא הצלחנו לפתוח את ההשוואה"
        description={message}
      />
    );
  }
}
