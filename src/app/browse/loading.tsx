import { Bone, BoneCards, BonePills, Loading as Placeholder } from "@/components/loading";

export default function Loading() {
  return (
    <Placeholder label="Loading pairs">
      <Bone w={180} h={44} />
      <BonePills />
      <BoneCards />
    </Placeholder>
  );
}
