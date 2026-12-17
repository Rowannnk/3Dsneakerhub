import "./[id]/order.css";
import { Bone, Loading as Placeholder } from "@/components/loading";

export default function Loading() {
  return (
    <Placeholder label="Loading your order">
      <Bone w={220} h={44} />
      <div className="order">
        <div><Bone className="bone-block" /><Bone className="bone-block" /></div>
        <div><Bone className="bone-block" /></div>
      </div>
    </Placeholder>
  );
}
