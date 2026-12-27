import styles from "./mushaf-reader.module.scss";

const DURATION = 710;
type Point = { x: number; y: number };

export function curlPage(paper: HTMLElement, overlay: HTMLElement, forward: boolean) {
  const { width, height } = paper.getBoundingClientRect();
  if (width <= 0 || height <= 0) return null;

  const bounds: Point[] = [
    { x: 0, y: 0 }, { x: width, y: 0 }, { x: width, y: height }, { x: 0, y: height },
  ];

  const copy = paper.cloneNode(true) as HTMLElement;
  copy.classList.add(styles.curlCopy);
  copy.style.height = `${height}px`;
  copy.querySelectorAll("[id]").forEach((node) => node.removeAttribute("id"));

  const fold = document.createElement("div");
  const back = document.createElement("div");
  fold.className = styles.curlFold;
  back.className = styles.curlBack;
  fold.append(back);

  const slot = overlay.parentElement;
  overlay.style.height = `${height}px`;
  slot?.style.setProperty("--turn-height", `${height}px`);
  overlay.replaceChildren(copy, fold);

  const clip = (element: HTMLElement, points: Point[]) => {
    element.style.visibility = points.length >= 3 ? "visible" : "hidden";
    element.style.clipPath = points.length >= 3
      ? `polygon(${points.map(({ x, y }) => `${forward ? x : width - x}px ${y}px`).join(",")})`
      : "";
  };

  function draw(t: number) {
    const travel = t * t * (3 - 2 * t);
    const dx = (2 * width + 4) * Math.max(travel, 0.00001);
    const dy = -Math.min(height * 0.48, width * 0.85) * Math.sin(travel * Math.PI);
    const length = Math.hypot(dx, dy);
    const nx = dx / length;
    const ny = dy / length;
    const crease = length / 2;
    const distance = ({ x, y }: Point) => x * nx + (y - height) * ny - crease;
    const front: Point[] = [];
    const lifted: Point[] = [];

    // Split the old page on the perpendicular bisector between the original
    // corner and its lifted position, then reflect the loose side over it.
    for (let i = 0; i < bounds.length; i += 1) {
      const point = bounds[i];
      const next = bounds[(i + 1) % bounds.length];
      const d = distance(point);
      const nextD = distance(next);

      (d >= 0 ? front : lifted).push(point);
      if ((d >= 0) !== (nextD >= 0)) {
        const ratio = d / (d - nextD);
        const edge = { x: point.x + (next.x - point.x) * ratio, y: point.y + (next.y - point.y) * ratio };
        front.push(edge);
        lifted.push(edge);
      }
    }

    clip(copy, front);
    clip(back, lifted.map((point) => {
      const offset = 2 * distance(point);
      return { x: point.x - offset * nx, y: point.y - offset * ny };
    }));

    const angle = Math.atan2(forward ? nx : -nx, -ny) * 180 / Math.PI;
    back.style.setProperty("--fold-angle", `${angle}deg`);
    back.style.setProperty("--fold-edge", `${crease}px`);
    fold.style.setProperty("--fold-shadow", `${0.42 * Math.sin(t * Math.PI)}`);
  }

  let frame = 0;
  let settle: (complete: boolean) => void = () => {};
  const finished = new Promise<boolean>((resolve) => { settle = resolve; });
  const observer = new ResizeObserver(() => {
    if (Math.abs(paper.getBoundingClientRect().width - width) > 1) cancel();
  });

  function cancel() {
    cancelAnimationFrame(frame);
    observer.disconnect();
    overlay.replaceChildren();
    overlay.style.removeProperty("height");
    slot?.style.removeProperty("--turn-height");
    settle(false);
  }

  const start = performance.now();
  function advance(now: number) {
    const progress = Math.min((now - start) / DURATION, 1);
    draw(progress);
    if (progress < 1) frame = requestAnimationFrame(advance);
    else settle(true);
  }

  draw(0);
  observer.observe(paper);
  frame = requestAnimationFrame(advance);
  return { finished, cancel };
}
