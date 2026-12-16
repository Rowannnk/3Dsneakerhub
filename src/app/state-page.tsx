import "./state-page.css";
import { ShoeOutline } from "./shoe-outline";

/** Text and actions beside one white card, for the empty, error and not-found screens. */
export function StatePage({ title, as: Title = "h1", children }: { title: string; as?: "h1" | "h2"; children: React.ReactNode }) {
  return (
    <section className="state">
      <div className="state-text">
        <Title>{title}</Title>
        {children}
      </div>
      <div className="state-art paper" aria-hidden="true">
        <ShoeOutline view="left" />
      </div>
    </section>
  );
}
