"use client";

import { useMemo, useState } from "react";
import { geoNaturalEarth1, geoPath, type GeoPermissibleObjects } from "d3-geo";
import { feature } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import topology from "world-atlas/countries-50m.json";
import indiaOfficial from "@/data/india-official.json";

const WIDTH = 960;
const HEIGHT = 500;

const projection = geoNaturalEarth1().fitSize([WIDTH, HEIGHT], { type: "Sphere" });
const pathGenerator = geoPath(projection);

// Natural Earth's India omitted here — see india-official.json, which
// follows India's official government boundary (Survey of India view:
// Ladakh and Jammu & Kashmir as claimed, full Arunachal Pradesh) rather
// than the internationally-contested convention.
const countries = feature(
  topology as unknown as Topology,
  (topology as unknown as Topology).objects.countries as GeometryCollection,
).features.filter((c) => (c.properties as { name: string }).name !== "India");

const indiaSubPaths = (
  indiaOfficial.geometry.geometries as GeoPermissibleObjects[]
)
  .map((g) => pathGenerator(g))
  .filter((d): d is string => Boolean(d));

// Sequential teal ramp: on a dark surface, "near zero" recedes toward the
// background rather than toward white (the anchor flips vs. a light
// surface). t is 0..1.
function tealStep(t: number): string {
  const lightness = 12 + t * 42; // 12% (blends into bg) -> 54% (bright)
  const saturation = 12 + t * 60;
  return `hsl(174, ${saturation}%, ${lightness}%)`;
}

export function WorldMap({ data }: { data: Record<string, number> }) {
  const [hover, setHover] = useState<{ name: string; count: number; x: number; y: number } | null>(null);
  const maxCount = useMemo(() => Math.max(1, ...Object.values(data)), [data]);

  function showHover(name: string, count: number, e: React.MouseEvent<SVGElement>) {
    const rect = e.currentTarget.ownerSVGElement!.getBoundingClientRect();
    setHover({ name, count, x: e.clientX - rect.left, y: e.clientY - rect.top });
  }

  const indiaCount = data["India"] ?? 0;
  const indiaFill = tealStep(indiaCount / maxCount);

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="w-full"
        role="img"
        aria-label="World map showing contributor count by country"
        onMouseLeave={() => setHover(null)}
      >
        {countries.map((c) => {
          const name = (c.properties as { name: string }).name;
          const count = data[name] ?? 0;
          const d = pathGenerator(c);
          if (!d) return null;
          return (
            <path
              key={name}
              d={d}
              fill={tealStep(count / maxCount)}
              stroke="#08090a"
              strokeWidth={0.5}
              onMouseMove={(e) => showHover(name, count, e)}
              onMouseEnter={(e) => showHover(name, count, e)}
              className="transition-opacity hover:opacity-80"
            />
          );
        })}
        <g
          onMouseMove={(e) => showHover("India", indiaCount, e)}
          onMouseEnter={(e) => showHover("India", indiaCount, e)}
          className="transition-opacity hover:opacity-80"
        >
          {indiaSubPaths.map((d, i) => (
            <path key={i} d={d} fill={indiaFill} stroke={indiaFill} strokeWidth={0.5} />
          ))}
        </g>
      </svg>
      {hover && (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-md border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs shadow-lg"
          style={{ left: hover.x, top: hover.y - 8 }}
        >
          <div className="text-zinc-200">{hover.name}</div>
          <div className="font-mono text-teal-400">
            {hover.count} contributor{hover.count === 1 ? "" : "s"}
          </div>
        </div>
      )}
    </div>
  );
}
