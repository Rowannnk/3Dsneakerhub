import "./my.css";
import { Bone, BoneCards, BonePills, Loading as Placeholder } from "@/components/loading";

export default function Loading() {
  return (
    <Placeholder label="Loading your account">
      <section className="account">
        <Bone w={64} h={64} className="bone-round" />
        <div><Bone w={200} h={32} /></div>
      </section>
      <BonePills count={4} />
      <BoneCards count={4} />
    </Placeholder>
  );
}
