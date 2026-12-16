import type { Foot } from "./foot-tracking";

// Add ?debug to the try-on address to see this. Debug view of what the tracker sees, before any smoothing. Points are in the tracker's own order.
const POINTS = ["ankle back", "ankle out", "ankle in", "ankle front", "heel out", "heel in", "little toe", "middle toe", "big toe"];
const LINES = [
  [0, 1], [1, 3], [3, 2], [2, 0], // round the ankle
  [0, 4], [0, 5], [4, 5], // heel
  [4, 6], [5, 8], [3, 7], // along the foot
  [6, 7], [7, 8], // across the toes
];
const COLORS = { left: "#00e5ff", right: "#ffe600" };

export function drawSkeleton(canvas: HTMLCanvasElement, feet: Foot[]) {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.round(window.innerWidth * ratio);
  const height = Math.round(window.innerHeight * ratio);
  if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
  const pen = canvas.getContext("2d")!;
  pen.clearRect(0, 0, width, height);
  pen.lineWidth = 2 * ratio;

  const write = (text: string, x: number, y: number, size: number) => {
    pen.font = `600 ${size * ratio}px sans-serif`;
    pen.strokeStyle = "#000";
    pen.strokeText(text, x, y);
    pen.fillText(text, x, y);
  };

  for (const foot of feet) {
    const side = foot.isRightHand ? "right" : "left";
    const points = foot.landmarks.map(([x, y]) => [((x + 1) / 2) * width, ((1 - y) / 2) * height]);
    pen.fillStyle = COLORS[side];
    pen.strokeStyle = COLORS[side];
    pen.beginPath();
    for (const [from, to] of LINES) {
      pen.moveTo(points[from][0], points[from][1]);
      pen.lineTo(points[to][0], points[to][1]);
    }
    pen.stroke();
    points.forEach(([x, y], i) => {
      pen.beginPath();
      pen.arc(x, y, 4 * ratio, 0, 2 * Math.PI);
      pen.fill();
      write(POINTS[i], x + 7 * ratio, y + 4 * ratio, 10);
    });
    const top = points.reduce((a, b) => (b[1] < a[1] ? b : a));
    write(`${side} foot ${Math.round(foot.detected * 100)}%`, top[0] - 40 * ratio, top[1] - 18 * ratio, 15);
  }
}
