// Shown when opened in Safari instead of the installed app: Safari and the home-screen app keep separate data.
export function isStandalone() {
  return navigator.standalone === true || window.matchMedia?.('(display-mode: standalone)').matches;
}

export default function InstallGate({ onContinue }) {
  return (
    <main className="gate">
      <h1>5k</h1>
      <p className="big">להתקין את האפליקציה במסך הבית</p>
      <ol>
        <li>לוחצים על כפתור השיתוף <span aria-hidden="true">⬆︎</span> בתחתית Safari</li>
        <li>גוללים ובוחרים <b>"הוספה למסך הבית"</b></li>
        <li>לוחצים <b>"הוסף"</b>, ופותחים את 5k מהאייקון החדש</li>
      </ol>
      <div className="card alert-warn">
        <b>חשוב:</b>
        <p>הנתונים ב-Safari ובאפליקציה המותקנת <b>נפרדים לגמרי</b>. רושמים אימונים רק מהאפליקציה המותקנת, אחרת הם לא יופיעו שם.</p>
      </div>
      <button className="btn ghost block" onClick={onContinue}>להמשיך בדפדפן (לצפייה בלבד)</button>
    </main>
  );
}
