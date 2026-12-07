import { useMemo } from "react";
import Shell from "../components/Shell.jsx";
import { Metric, Count } from "../components/Metric.jsx";
import { money, lbl, tests, total, discount, net, ssGet } from "../lib/utils.js";

const day = (d) => (d ? new Date(d).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }) : "—");

function group(orders, keys) {
  const m = new Map();
  orders.forEach((o) => {
    keys(o).forEach(({ k, price }) => {
      const r = m.get(k) || { k, orders: new Set(), tests: 0, amt: 0 };
      r.orders.add(o.id ?? o.lab_order_no); r.tests += 1; r.amt += price; m.set(k, r);
    });
  });
  return [...m.values()].map((r) => ({ ...r, orders: r.orders.size })).sort((a, b) => b.amt - a.amt);
}

function Table({ title, rows, first, limit, wide }) {
  const shown = limit ? rows.slice(0, limit) : rows;
  return (
    <div id={"s-" + title.toLowerCase().replace(/\s+/g, "-")} className={"tbl tw sbox" + (wide ? " wide" : "")}>
      <div className="sh2">{title}</div>
      <table>
        <thead><tr><th>{first}</th><th className="n">Orders</th><th className="n">Tests</th><th className="n">Amount</th></tr></thead>
        <tbody>{shown.length ? shown.map((r) => (
          <tr key={r.k}><td><strong>{r.k}</strong></td><td className="n">{r.orders}</td><td className="n">{r.tests}</td><td className="n"><strong>{money(r.amt)}</strong></td></tr>
        )) : <tr><td colSpan="4" className="sm">No data</td></tr>}</tbody>
      </table>
    </div>
  );
}

export default function Summary() {
  const ses = ssGet("labOrdersSession");
  const data = ses?.data || [];
  const v = useMemo(() => {
    const line = (f) => (o) => (tests(o).length ? tests(o) : []).map((t) => ({ k: f(o, t) || "—", price: +t.price || 0 }));
    const paid = data.filter((o) => o.is_paid);
    return {
      doctor: group(data, line((o) => o.doctor?.user_name)),
      cat: group(data, line((o, t) => t.ipd_category?.category_name)),
      test: group(data, line((o, t) => t.billing_item?.name)),
      day: group(data, line((o) => day(o.order_date))).sort((a, b) => (a.k < b.k ? 1 : -1)),
      mode: group(data, line((o) => o.payer_details?.payment_type || "Cash")),
      billed: data.reduce((s, o) => s + total(o), 0),
      disc: data.reduce((s, o) => s + discount(o), 0),
      netAmt: data.reduce((s, o) => s + net(o), 0),
      paidAmt: paid.reduce((s, o) => s + net(o), 0),
    };
  }, [data]);

  const unpaid = data.filter((o) => !o.is_paid);
  const top = (a) => (a[0] ? `${a[0].k}` : "—");
  const stats = data.length ? [
    ["Avg per order", money(Math.round(v.billed / data.length))],
    ["Tests per order", (v.test.reduce((n, r) => n + r.tests, 0) / data.length).toFixed(1)],
    ["Unpaid orders", `${unpaid.length} · ${money(unpaid.reduce((a, o) => a + net(o), 0))}`],
    ["Top doctor", top(v.doctor)],
    ["Top category", top(v.cat)],
    ["Top test", top(v.test)],
  ] : [];
  const jump = (id) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  const links = [["Day-wise", "s-day-wise"], ["Payment mode", "s-payment-mode"], ["Doctor-wise", "s-doctor-wise"], ["Category-wise", "s-category-wise"], ["Top tests", "s-top-tests"]];
  const side = data.length ? (
    <div>
      <section className="fg">
        <div className="fgh" style={{ cursor: "default" }}><span>Quick stats</span></div>
        <div style={{ padding: "0 6px 10px", display: "grid", gap: 8 }}>
          {stats.map(([k, val]) => (
            <div key={k} style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 13 }}>
              <span className="sm">{k}</span><strong style={{ textAlign: "right", minWidth: 0, overflowWrap: "anywhere" }}>{val}</strong>
            </div>
          ))}
        </div>
      </section>
      <section className="fg">
        <div className="fgh" style={{ cursor: "default" }}><span>Jump to</span></div>
        <div style={{ padding: "0 2px 10px", display: "grid" }}>
          {links.map(([t, id]) => <button key={id} type="button" className="lnk" style={{ textAlign: "left" }} onClick={() => jump(id)}>{t}</button>)}
        </div>
      </section>
    </div>
  ) : null;

  return (
    <Shell title="Summary" subtitle="Diagnostics" side={side}>
      {data.length ? (
        <>
          <p className="sm" style={{ margin: "4px 2px 14px" }}>{lbl(ses.start)} – {lbl(ses.end)} · from the orders fetched in Lab Orders</p>
          <div className="metrics">
            <Metric cls="blue" label="Orders" icon={<><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /></>}><Count to={data.length} /></Metric>
            <Metric cls="rose" label="Tests" icon={<path d="M22 12h-4l-3 9L9 3l-3 9H2" />}><Count to={v.test.reduce((n, r) => n + r.tests, 0)} /></Metric>
            <Metric cls="amber" label="Billed" icon={<path d="M6 3h12M6 8h12M6 13l8.5 8M6 13h3a4 4 0 0 0 0-8" />}><Count to={v.billed} fmt={money} /></Metric>
            <Metric cls="rose" label="Discount" icon={<path d="M19 5L5 19" />}><Count to={v.disc} fmt={money} /></Metric>
            <Metric cls="blue" label="Net" icon={<path d="M6 3h12M6 8h12M6 13l8.5 8M6 13h3a4 4 0 0 0 0-8" />}><Count to={v.netAmt} fmt={money} /></Metric>
            <Metric cls="green" label="Paid" icon={<path d="M8 12.5l3 3 5-6" />}><Count to={v.paidAmt} fmt={money} /></Metric>
          </div>
          <div className="sgrid">
            <Table title="Day-wise" first="Date" rows={v.day} />
            <Table title="Payment mode" first="Mode" rows={v.mode} />
            <Table title="Doctor-wise" first="Doctor" rows={v.doctor} />
            <Table title="Category-wise" first="Category" rows={v.cat} />
            <Table title="Top tests" first="Test" rows={v.test} limit={20} wide />
          </div>
        </>
      ) : (
        <section className="panel"><h3 style={{ margin: 0 }}>Summary</h3>
          <p className="sm" style={{ margin: "6px 0 0" }}>No orders loaded. Go to Lab Orders, pick dates and press Fetch orders, then come back here.</p></section>
      )}
    </Shell>
  );
}
