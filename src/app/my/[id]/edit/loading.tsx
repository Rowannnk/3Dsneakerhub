import { Bone, Loading as Placeholder } from "@/components/loading";

export default function Loading() {
  return (
    <Placeholder label="Loading your listing">
      <Bone w={220} h={44} />
      <Bone className="bone-block" />
      <Bone className="bone-block" />
    </Placeholder>
  );
}
