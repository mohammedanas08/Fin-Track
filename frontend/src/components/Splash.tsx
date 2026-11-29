import { useEffect, useState } from 'react';

/**
 * Startup screen. Android shows a plain #0B5039 field while the app loads (no system
 * icon), so this screen opens on that exact field and draws the mark onto it: the tile
 * settles in at the centre, the line draws, the coin lands, the name rises underneath,
 * a soft glow comes up behind, then the field lifts away to reveal the app.
 */
export function Splash({ onDone }: { onDone: () => void }) {
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t1 = setTimeout(() => setLeaving(true), reduced ? 250 : 1600);
    const t2 = setTimeout(onDone, reduced ? 400 : 2100);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [onDone]);

  return (
    <div className={'ft-splash' + (leaving ? ' leaving' : '')} aria-hidden>
      <style>{`
        .ft-splash{position:fixed;inset:0;z-index:100;background:#0B5039;
          transition:clip-path .5s cubic-bezier(.7,0,.2,1), opacity .5s ease;clip-path:inset(0 0 0 0 round 0)}
        .ft-splash::before{content:"";position:absolute;inset:0;opacity:0;
          background:radial-gradient(90% 60% at 50% 50%,#168A5E 0%,rgba(11,80,57,0) 70%);
          animation:sp-glow 1s cubic-bezier(.16,1,.3,1) .35s forwards}
        .ft-splash.leaving{clip-path:inset(0 0 100% 0 round 0 0 48px 48px);opacity:.6}
        .ft-splash svg{position:absolute;left:50%;top:50%;width:112px;height:112px;margin:-56px 0 0 -56px;filter:drop-shadow(0 18px 30px rgba(0,0,0,.28))}
        .ft-splash .sp-tile{transform-box:fill-box;transform-origin:center;opacity:0;animation:sp-tile .6s cubic-bezier(.16,1,.3,1) forwards}
        .ft-splash .line{stroke-dasharray:90;stroke-dashoffset:90;animation:sp-draw .65s cubic-bezier(.65,0,.35,1) .3s forwards}
        .ft-splash .coin{transform-box:fill-box;transform-origin:center;transform:scale(0);animation:sp-coin .45s cubic-bezier(.16,1,.3,1) .85s forwards}
        .ft-splash .words{position:absolute;left:0;right:0;top:calc(50% + 78px);display:flex;flex-direction:column;align-items:center;gap:10px}
        .ft-splash .name{color:#fff;font:800 28px/1 Manrope,system-ui,sans-serif;letter-spacing:-.02em;opacity:0;transform:translateY(10px);animation:sp-rise .5s cubic-bezier(.16,1,.3,1) .95s forwards}
        .ft-splash .tag{color:#B9E4CE;font:600 13px/1 Manrope,system-ui,sans-serif;letter-spacing:.02em;opacity:0;transform:translateY(8px);animation:sp-rise .5s cubic-bezier(.16,1,.3,1) 1.1s forwards}
        @keyframes sp-glow{to{opacity:1}}
        @keyframes sp-tile{from{opacity:0;transform:scale(.86)}to{opacity:1;transform:scale(1)}}
        @keyframes sp-draw{to{stroke-dashoffset:0}}
        @keyframes sp-coin{to{transform:scale(1)}}
        @keyframes sp-rise{to{opacity:1;transform:none}}
      `}</style>
      <svg viewBox="0 0 100 100">
        <rect className="sp-tile" width="100" height="100" rx="28" fill="#fff" fillOpacity=".1" stroke="#fff" strokeOpacity=".18" />
        <path className="line" d="M24 66 L42 48 L55 59 L74 38" fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
        <circle className="coin" cx="74" cy="34" r="9" fill="#9EE6C2" />
      </svg>
      <div className="words">
        <div className="name">FinTrack</div>
        <div className="tag">Your money, on your phone</div>
      </div>
    </div>
  );
}
