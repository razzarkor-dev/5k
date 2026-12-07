# 5k

**עברית** · [English](#english)

אפליקציית PWA אישית לאימון לקראת 5 ק"מ במרתון תל אביב (26.02.2027): תוכנית של 14 שבועות שמשלבת כוח, ריצה, שיקום ברך ותזונה. האפליקציה אומרת מה לעשות היום, מאפשרת לרשום אימון בכמה לחיצות, ומחשבת לבד התקדמות (התקדמות כפולה), התאמות לכאב ברך, קיפאון והתראות משקל.

- עובדת בלי אינטרנט ומותקנת על מסך הבית של האייפון
- כל הנתונים נשמרים מקומית במכשיר (IndexedDB), עם ייצוא ושחזור גיבוי לקובץ
- ממשק בעברית מלאה, מימין לשמאל, מותאם לנייד ולמצב כהה

> צילום מסך: בקרוב

**טכנולוגיות:** React + Vite · vite-plugin-pwa · Dexie (IndexedDB) · Recharts · CSS עם משתנים · Vitest

---

## English

A personal, offline-first PWA for a 14-week 5K training plan (Tel Aviv Marathon, Feb 26 2027) combining strength, running, knee rehab and nutrition. It tells you what to do today, logs a workout in a few taps, and computes progression on its own — double progression, knee-pain load adjustments, plateau detection, weight-trend calorie suggestions and a run-progress gate.

- Installable on the iPhone home screen, works fully offline
- All data stays on the device (IndexedDB via Dexie), with JSON backup export/restore through the iOS share sheet
- Fully Hebrew, right-to-left, mobile-first UI with automatic dark mode

> Screenshot: coming soon

**Stack:** React + Vite · vite-plugin-pwa · Dexie (IndexedDB) · Recharts · plain CSS with custom properties · Vitest (logic tests)

### Develop

```bash
npm install
npm run dev     # dev server (also on your LAN)
npm test        # logic tests
npm run build   # production build
```

The training plan lives in `plan.json` (read-only source of truth). Append `?date=2026-12-09` to the URL to preview the app as if it were another day.
