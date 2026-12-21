import "styled-components";
import type { AppTheme } from "./theme";

declare module "styled-components" {
  // Interface is required here for declaration merging.
  export interface DefaultTheme extends AppTheme {}
}
