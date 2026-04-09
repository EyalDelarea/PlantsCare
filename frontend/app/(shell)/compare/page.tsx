import { CompareSlider } from "@/components/compare/compare-slider";
import { ReadState } from "@/components/read-state";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { balconyApi } from "@/lib/api";
import { formatPhotoDateLabel } from "@/lib/utils";

function formatCompareLabel(
  photo: { capture_date?: string | null; uploaded_at?: string | null },
  fallback: string,
) {
  const dateLabel = formatPhotoDateLabel(photo);
  return dateLabel === "ללא תאריך" ? fallback : `${fallback} · ${dateLabel}`;
}

export default async function ComparePage({
  searchParams,
}: {
  searchParams?: Promise<{ plant?: string; slug?: string }>;
}) {
  const resolvedParams = await searchParams;
  const selectedSlug = resolvedParams?.plant ?? resolvedParams?.slug;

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
    const photos =
      plant.gallery.length > 0
        ? plant.gallery
        : plant.image
          ? [
              {
                id: -1,
                image_url: plant.image,
                thumbnail_url: plant.image,
                capture_date: null,
                view_type: null,
                uploaded_at: null,
              },
            ]
          : [];

    if (photos.length === 0) {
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

    const after = photos[0];
    const before = photos[1] ?? photos[0];
    const afterLabel = formatCompareLabel(after, "הצילום האחרון");
    const beforeLabel =
      photos.length > 1 ? formatCompareLabel(before, "זה שלפניו") : "אותו צילום";

    return (
      <div className="space-y-6 md:space-y-8">
        <section className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-metric text-xs font-medium tracking-[0.18em] text-on-surface-muted">
              השוואה חזותית
            </p>
            <h1 className="mt-3 font-headline text-2xl font-extrabold tracking-tight sm:text-3xl">
              השוואה ויזואלית
            </h1>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-on-surface-muted sm:text-base">
              {plant.name_he} · {plant.location}
            </p>
          </div>
          <Button className="w-full sm:w-auto" href={`/plants/${plant.slug}`} variant="secondary">
            <Icon name="arrow_forward" />
            חזור לפרטי הצמח
          </Button>
        </section>

        <div className="grid gap-6 lg:grid-cols-12 lg:gap-8">
          <div className="min-w-0 space-y-4 lg:col-span-8">
            <CompareSlider
              after={after.image_url}
              afterLabel={afterLabel}
              before={before.image_url}
              beforeLabel={beforeLabel}
            />

            <div className="no-scrollbar flex gap-4 overflow-x-auto pb-2">
              {photos.map((photo, index) => (
                <div
                  key={`${photo.id}-${index}`}
                  className="white-card min-w-[144px] overflow-hidden rounded-[14px]"
                >
                  <img
                    alt={`${plant.name_he} ${index + 1}`}
                    className="aspect-square w-[144px] object-cover"
                    src={photo.thumbnail_url ?? photo.image_url}
                  />
                  <div className="p-3">
                    <p className="text-sm font-semibold">{formatPhotoDateLabel(photo)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="min-w-0 space-y-4 lg:col-span-4">
            <section className="assistant-wash rounded-[1.45rem] p-4 md:rounded-[1.7rem] md:p-5">
              <div className="flex items-center gap-3">
                <Icon className="text-tertiary" filled name="auto_awesome" />
                <h2 className="font-headline text-xl font-extrabold text-caution sm:text-2xl">
                  ניתוח שינויים
                </h2>
              </div>
              <div className="mt-5 space-y-4">
                <p className="text-sm leading-6 text-on-surface">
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

            <section className="white-card rounded-[14px] p-4 sm:p-5">
              <h2 className="font-headline text-xl font-extrabold sm:text-2xl">נקודות בדיקה</h2>
              <div className="mt-5 space-y-3">
                {[
                  "צלם שוב רק אם יש שינוי חדש לעומת התמונה הנוכחית",
                  "בדוק שהצילום הבא שומר על אותה זווית",
                  "השתמש בהשוואה רק עבור אותו צמח, לא בין צמחים שונים",
                ].map((item) => (
                  <div key={item} className="paper-soft rounded-[12px] p-4 text-sm font-semibold">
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
