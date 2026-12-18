// Fixture entry — the REAL App (routes, guards, layouts, pages) over a fake Supabase client.
// `?as=member|task_lead|admin|none` selects the fictional identity; the URL path selects the screen.
import { createRoot } from 'react-dom/client';
import App from '../src/App';
import '../src/index.css';
import './ribbon.css';
import { ImportScreen } from './import-screen';

// Headless capture runs on a virtual clock where requestAnimationFrame never ticks, so Recharts' bar
// animation stays at width 0 and renders nothing. Drive it from setTimeout instead (fixture-only).
if (typeof window !== 'undefined') {
  window.requestAnimationFrame = (cb: FrameRequestCallback) => window.setTimeout(() => cb(performance.now()), 16);
  window.cancelAnimationFrame = (id: number) => window.clearTimeout(id);
}

function Ribbon() {
  return (
    <div id="fixture-ribbon" dir="rtl" aria-hidden="true">
      <span>عرض تجريبي ببيانات افتراضية</span>
      <span className="en">SYNTHETIC DEMO DATA · FIXTURE RENDER</span>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <>
    <Ribbon />
    {new URLSearchParams(location.search).get('screen') === 'import' ? <ImportScreen /> : <App />}
  </>,
);
