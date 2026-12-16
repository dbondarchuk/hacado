import { Columns2, Rows2 } from "lucide-react";
import { createGridLineStyle } from "./grid-line";
import {
  gridColumnEndStyleDefinition,
  gridColumnStartStyleDefinition,
  gridRowEndStyleDefinition,
  gridRowStartStyleDefinition,
} from "./grid-placement.definition";

export const gridColumnStartStyle = createGridLineStyle({
  ...gridColumnStartStyleDefinition,

  icon: Columns2,
});

export const gridColumnEndStyle = createGridLineStyle({
  ...gridColumnEndStyleDefinition,

  icon: Columns2,
});

export const gridRowStartStyle = createGridLineStyle({
  ...gridRowStartStyleDefinition,

  icon: Rows2,
});

export const gridRowEndStyle = createGridLineStyle({
  ...gridRowEndStyleDefinition,

  icon: Rows2,
});
