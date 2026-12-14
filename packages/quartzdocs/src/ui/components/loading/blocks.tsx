/* Generated from loading.dev (MIT). See THIRD_PARTY_NOTICES.md. */
import { omit } from "solid-js";
import { spinnerRoot, step, type SpinnerProps } from "./shared";

export type BlocksSweep = "columns" | "diagonal" | "rows";

export const DEFAULT_BLOCKS_SWEEP: BlocksSweep = "diagonal";

export interface BlocksProps extends SpinnerProps {
  sweep?: BlocksSweep;
}

const SIDE = 3;

interface Cell {
  col: number;
  row: number;
}

const CELLS: Cell[] = Array.from({ length: SIDE * SIDE }, (_, index) => ({
  col: index % SIDE,
  row: Math.floor(index / SIDE),
}));

const SWEEPS: Record<
  BlocksSweep,
  { count: number; place: (cell: Cell) => number }
> = {
  columns: { count: SIDE, place: ({ col }) => col },
  diagonal: { count: SIDE * 2 - 1, place: ({ col, row }) => row + col },
  rows: { count: SIDE, place: ({ row }) => row },
};

export function Blocks(props: BlocksProps) {
  const rest = omit(props, "sweep");
  const place = (cell: Cell) => SWEEPS[props.sweep ?? DEFAULT_BLOCKS_SWEEP].place(cell);
  return (
    <div {...spinnerRoot("blocks", rest)}>
      {CELLS.map((cell) => (
        <div
          class={`ld-blocks-cell ld-blocks-cell-${(props.sweep ?? DEFAULT_BLOCKS_SWEEP)}`}
          style={step(place(cell))}
        />
      ))}
    </div>
  );
}
