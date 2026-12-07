import { useEffect, useRef, useState } from "react";
import { CalIcon, Chevron } from "./Icons.jsx";
import { MN, iso, isoOf, lbl, shift } from "../lib/utils.js";

/* single-day quick picks */
const dayChips = () => [
  { label: "Today", start: shift(0), end: shift(0) },
  { label: "Yesterday", start: shift(-1), end: shift(-1) },
];

/* last N full months before the current one: [{label, start, end}] */
const prevMonths = (n = 4) => {
  const now = new Date(), out = [];
  for (let k = 1; k <= n; k++) {
    const d = new Date(now.getFullYear(), now.getMonth() - k, 1);
    const y = d.getFullYear(), m = d.getMonth();
    out.push({
      label: MN[m] + (y !== now.getFullYear() ? " " + y : ""),
      start: iso(y, m, 1),
      end: iso(y, m, new Date(y, m + 1, 0).getDate()),
    });
  }
  return out;
};

const toView = (s) => {
  const d = s ? new Date(s + "T00:00:00") : new Date();
  return { y: d.getFullYear(), m: d.getMonth() };
};

/* One month calendar (used twice: start + end). */
function Cal({ title, onToday, active, view, setView, start, end, picked, min, onPick, hover, setHover }) {
  const [mode, setMode] = useState("days");

  const nav = (dir) => {
    if (mode === "days") {
      let { y, m } = view; m += dir;
      if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; }
      setView({ y, m });
    } else setView({ ...view, y: view.y + dir });
  };

  const td = isoOf(new Date());

  const cells = [];
  if (mode === "days") {
    const first = new Date(view.y, view.m, 1).getDay();
    const dim = new Date(view.y, view.m + 1, 0).getDate();
    const prev = new Date(view.y, view.m, 0).getDate();
    for (let p = first - 1; p >= 0; p--)
      cells.push(<div key={"p" + p} className="c out"><button type="button" className="d" tabIndex={-1}>{prev - p}</button></div>);
    for (let d = 1; d <= dim; d++) {
      const i = iso(view.y, view.m, d);
      const off = (!!min && i < min) || i > td; // past start date / future dates are disabled
      const cls = ["c", i === td && "today", i === picked && "sel", off && "off"].filter(Boolean).join(" ");
      cells.push(
        <div key={i} className={cls} onMouseOver={() => setHover && setHover(i)}>
          <button type="button" className="d" disabled={off} onClick={() => onPick(i)}>{d}</button>
        </div>
      );
    }
    const used = first + dim, rem = used % 7 ? 7 - (used % 7) : 0;
    for (let n = 1; n <= rem; n++)
      cells.push(<div key={"n" + n} className="c out"><button type="button" className="d" tabIndex={-1}>{n}</button></div>);
  }

  return (
    <div className={"cal" + (active ? " active" : "")}>
      <div className="cal-head"><div className="cal-title">{title}</div>{onToday && <button type="button" className="lnk cal-today" onClick={onToday}>Today</button>}</div>
      <div className="ch">
        <button type="button" className={"ttl" + (mode === "months" ? " up" : "")} onClick={() => setMode(mode === "days" ? "months" : "days")}>
          {mode === "days" ? `${MN[view.m]} ${view.y}` : view.y}<Chevron />
        </button>
        <div className="nav">
          <button type="button" className="nb" onClick={() => nav(-1)}><svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6" /></svg></button>
          <button type="button" className="nb" onClick={() => nav(1)}><Chevron /></button>
        </div>
      </div>
      {mode === "days" ? (
        <>
          <div className="wk">{["S", "M", "T", "W", "T", "F", "S"].map((w, i) => <div key={i}>{w}</div>)}</div>
          <div className="days" onMouseLeave={() => setHover && setHover("")}>{cells}</div>
        </>
      ) : (
        <div className="mg">
          {MN.map((n, i) => (
            <button key={n} type="button" className={"mo" + (i === view.m ? " sel" : "")} onClick={() => { setView({ ...view, m: i }); setMode("days"); }}>{n.slice(0, 3)}</button>
          ))}
        </div>
      )}
    </div>
  );
}

/* Range picker with two separate calendars. value = {start, end} (YYYY-MM-DD strings). */
export default function DateRange({ start, end, onChange, label = "Date range" }) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0); // 0 = choosing start, 1 = choosing end
  const [sView, setSView] = useState(toView(start));
  const [eView, setEView] = useState(toView(end || start));
  const wrap = useRef(null);

  useEffect(() => {
    const onDoc = (e) => { if (wrap.current && !wrap.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("click", onDoc);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("click", onDoc); document.removeEventListener("keydown", onKey); };
  }, []);

  // when a range is restored from outside, jump the calendars to it
  useEffect(() => {
    if (start) setSView(toView(start));
    if (end) setEView(toView(end));
    else if (start) setEView(toView(start));
  }, [start, end]);

  const openCal = (s) => {
    setStep(s);
    setSView(toView(start));
    setEView(toView(end || start));
    setOpen(true);
  };

  const onBox = (st) => {
    if (open && step === st) { setOpen(false); return; }
    openCal(st);
  };

  const pickStart = (i) => {
    // if the new start is after the current end, reset the end
    const keepEnd = end && i <= end ? end : "";
    onChange(i, keepEnd);
    setEView(toView(keepEnd || i));
    setOpen(false);
  };

  const pickEnd = (i) => {
    onChange(start || i, i);
    if (!start) setSView(toView(i));
    setOpen(false);
  };

  const pickMonth = (mo) => {
    onChange(mo.start, mo.end);
    setSView(toView(mo.start));
    setEView(toView(mo.end));
    setOpen(false);
  };

  const popFor = (st) => (
    <div className={"pop" + (open && step === st ? " open" : "")} onClick={(e) => e.stopPropagation()}>
      {st === 0 ? (
        <Cal title="Start date" active view={sView} setView={setSView}
          start={start} end={end} picked={start} onPick={pickStart} />
      ) : (
        <Cal title="End date" onToday={() => pickEnd(isoOf(new Date()))} active view={eView} setView={setEView}
          start={start} end={end} picked={end} min={start} onPick={pickEnd} />
      )}
    </div>
  );

  return (
    <div className="rng" ref={wrap}>
      <label>{label}</label>
      <div className="rfield split">
        <div className="fwrap">
          <div id="ps" tabIndex={0} className={"fbox" + (start ? " has" : "") + (open && step === 0 ? " on" : "")} onClick={() => onBox(0)}>
            <CalIcon />
            <span className="fval">{start ? lbl(start) : "Start date"}</span>
          </div>
          {popFor(0)}
        </div>
        <div className="fwrap end">
          <div id="pe" tabIndex={0} className={"fbox" + (end ? " has" : "") + (open && step === 1 ? " on" : "")} onClick={() => onBox(1)}>
            <CalIcon />
            <span className="fval">{end ? lbl(end) : "End date"}</span>
          </div>
          {popFor(1)}
        </div>
        <div className="mchips">
          {[...dayChips(), ...prevMonths()].map((mo) => (
            <button key={mo.label} type="button" className={"mchip" + (start === mo.start && end === mo.end ? " on" : "")} onClick={() => pickMonth(mo)}>{mo.label}</button>
          ))}
        </div>
      </div>
    </div>
  );
}
