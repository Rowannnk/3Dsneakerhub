import { Bone, Loading as Placeholder } from "@/components/loading";

export default function Loading() {
  return (
    <Placeholder label="Loading brands">
      <h1>Brands</h1>
      <ul className="brands">
        {Array.from({ length: 12 }, (_, i) => (
          <li key={i}>
            <Bone className="bone-photo" />
            <Bone w="60%" h={18} />
          </li>
        ))}
      </ul>
    </Placeholder>
  );
}
