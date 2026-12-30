import { useState } from 'react';
import { cn } from '@/lib/cn';

/*
 * Crates on a pallet, drawn as lines. The stack under the pointer lifts its top crate, and the stacks
 * around it follow a little. Follows the ten rules of Hairline (github.com/lucasmarkes/hairline).
 */

type Point = readonly [x: number, y: number];

interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  bottom: number;
  top: number;
}

const CELL = 46;
const CRATE_HEIGHT = 34;
/** Space between a crate and the edge of its place on the pallet. */
const MARGIN = 0.07;
const PALLET_HEIGHT = 9;
const LIFT = 16;
/** How much less each stack lifts, and how much later, for every step away from the pointer. */
const LIFT_LOSS = 7;
const DELAY_MS = 40;

/** Crates on each place, from the back of the pallet to the front. */
const STACKS = [
  [3, 3, 2, 1],
  [3, 2, 2, 1],
  [2, 1, 1, 0],
];
const COLUMNS = 4;
const ROWS = STACKS.length;

const places = STACKS.flatMap((row, y) => row.map((crates, x) => ({ x, y, crates }))).sort(
  (a, b) => a.x + a.y - (b.x + b.y),
);
type Place = (typeof places)[number];

/** The stack that is bright until the pointer chooses one. */
const RESTING_PLACE = places.find(({ x, y }) => x === 1 && y === 1);

/** Turns a place on the ground and a height into a point of the drawing. */
function project(x: number, y: number, height: number): Point {
  return [(x - y) * CELL, ((x + y) * CELL) / 2 - height];
}

function towards([x, y]: Point, [toX, toY]: Point, distance: number): string {
  const share = Math.min(distance / Math.hypot(toX - x, toY - y), 0.5);
  return `${(x + (toX - x) * share).toFixed(1)} ${(y + (toY - y) * share).toFixed(1)}`;
}

/** A closed shape with round corners. */
function roundedShape(points: readonly Point[], radius: number): string {
  const corners = points.map((point, index) => {
    const before = points.at(index - 1) ?? point;
    const after = points[(index + 1) % points.length] ?? point;
    const corner = `${point[0].toFixed(1)} ${point[1].toFixed(1)}`;
    return `${towards(point, before, radius)}Q${corner} ${towards(point, after, radius)}`;
  });
  return `M${corners.join('L')}Z`;
}

function line(...points: readonly Point[]): string {
  return `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}`;
}

function outline({ x0, y0, x1, y1, bottom, top }: Box): string {
  return roundedShape(
    [
      project(x0, y0, top),
      project(x1, y0, top),
      project(x1, y0, bottom),
      project(x1, y1, bottom),
      project(x0, y1, bottom),
      project(x0, y1, top),
    ],
    5,
  );
}

/** The near edges of the top. The upright corner is left out, as Hairline does. */
function crease({ x0, y0, x1, y1, top }: Box): string {
  const inset = 0.05;
  const front = project(x1 - inset, y1 - inset, top);
  const left = project(x0 + inset, y1 - inset, top);
  const right = project(x1 - inset, y0 + inset, top);
  const corner = `${front[0].toFixed(1)} ${front[1].toFixed(1)}`;
  return `${line(left)}L${towards(front, left, 5)}Q${corner} ${towards(front, right, 5)}L${right.map((value) => value.toFixed(1)).join(' ')}`;
}

/** The tape over the lid, which ends on the side of the crate. */
function tape({ x0, y0, x1, y1, top }: Box): string {
  const middle = (y0 + y1) / 2;
  return [middle - 0.08, middle + 0.08]
    .map((y) => line(project(x0, y, top), project(x1, y, top), project(x1, y, top - 9)))
    .join('');
}

function crateBox({ x, y }: Place, level: number): Box {
  const bottom = level * CRATE_HEIGHT;
  return {
    x0: x + MARGIN,
    y0: y + MARGIN,
    x1: x + 1 - MARGIN,
    y1: y + 1 - MARGIN,
    bottom,
    top: bottom + CRATE_HEIGHT - 2,
  };
}

const PALLET: Box = {
  x0: -0.12,
  y0: -0.12,
  x1: COLUMNS + 0.12,
  y1: ROWS + 0.12,
  bottom: -PALLET_HEIGHT,
  top: 0,
};

const bodyClassName = 'fill-primary-strong stroke-white/55';
const detailClassName = 'fill-none stroke-white/35';

export function StockFigure({ className }: { className?: string }) {
  const [chosen, setChosen] = useState<Place>();
  const bright = chosen ?? RESTING_PLACE;

  return (
    <svg
      viewBox="-156 -118 356 298"
      aria-hidden="true"
      className={cn('stroke-[1.25]', className)}
      strokeLinejoin="round"
      strokeLinecap="round"
      onPointerLeave={() => {
        setChosen(undefined);
      }}
    >
      <path d={outline(PALLET)} className={bodyClassName} />
      <path d={crease(PALLET)} className={detailClassName} />
      {places.map((place) => {
        const distance = chosen ? Math.hypot(place.x - chosen.x, place.y - chosen.y) : undefined;
        const lift = distance === undefined ? 0 : Math.max(LIFT - distance * LIFT_LOSS, 0);
        return (
          <g key={`${String(place.x)}-${String(place.y)}`}>
            {Array.from({ length: place.crates }, (_, level) => {
              const isTop = level === place.crates - 1;
              const box = crateBox(place, level);
              return (
                <g
                  key={level}
                  className="pointer-events-none transition-transform duration-700 ease-[cubic-bezier(.32,.72,0,1)]"
                  {...(isTop && {
                    style: {
                      transform: `translateY(${String(-lift)}px)`,
                      transitionDelay: `${String((distance ?? 0) * DELAY_MS)}ms`,
                    },
                  })}
                >
                  <path
                    d={outline(box)}
                    className={cn(bodyClassName, isTop && place === bright && 'stroke-white')}
                  />
                  <path d={crease(box)} className={detailClassName} />
                  {isTop && <path d={tape(box)} className={detailClassName} />}
                </g>
              );
            })}
            {/* Stays where the stack rests, so a crate that lifts never leaves the pointer. */}
            <path
              d={outline({
                ...crateBox(place, 0),
                top: Math.max(place.crates * CRATE_HEIGHT, 1),
              })}
              className="fill-transparent stroke-none"
              onPointerEnter={() => {
                setChosen(place);
              }}
            />
          </g>
        );
      })}
    </svg>
  );
}
