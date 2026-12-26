import type { Metadata } from "next";
import { getMasthead, getSettings } from "@/lib/data";

export const metadata: Metadata = {
  title: "Masthead",
  description: "The editors, writers and faculty advisor of the Undergraduate Law Journal at Indiana University.",
};

export default async function Masthead() {
  const [sections, settings] = await Promise.all([getMasthead(), getSettings()]);
  return (
    <div className="wrap page">
      <h1>Masthead</h1>
      {settings.masthead_volume && <p className="lead">{settings.masthead_volume}</p>}
      <div className="masthead">
        {sections.filter((s) => s.members.length || s.empty_note).map((s) => (
          <section className="split" key={s.id}>
            <h2>{s.title}</h2>
            {s.members.length ? (
              <ul className="people">
                {s.members.map((m) => (
                  <li key={m.id}>
                    <p className="person">{m.name}</p>
                    {m.role && <p>{m.role}</p>}
                    {m.note && <p className="small">{m.note}</p>}
                  </li>
                ))}
              </ul>
            ) : <p className="aside">{s.empty_note}</p>}
          </section>
        ))}
      </div>
    </div>
  );
}
