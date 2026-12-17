import { Bone, BoneCards, BonePills, Loading as Placeholder } from "@/components/loading";

export default function Loading() {
  return (
    <Placeholder label="Loading pairs">
      <Bone w={180} h={44} />
      <div className="stack">
        <Bone h={56} className="bone-pill" />
        <Bone h={72} />
      </div>
      <BonePills />
      <BoneCards />
    </Placeholder>
  );
}
