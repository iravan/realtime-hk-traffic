// opencc-js exposes "opencc-js/to/jp" at runtime through its wildcard
// export, but ships no type declaration for it. Declare the shape the
// package itself gives that module: a list of dictionary groups.
declare module "opencc-js/to/jp" {
  import type { DictGroup } from "opencc-js/core";

  const jp: readonly DictGroup[];
  export default jp;
}
