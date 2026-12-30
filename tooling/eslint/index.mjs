import importBoundary from "./import-boundary.mjs";
import noComments from "./no-comments.mjs";
import outsideSource from "./outside-source.mjs";
import requireModule from "./require-module.mjs";
import testDiscipline from "./test-discipline.mjs";
import typescriptOnly from "./typescript-only.mjs";

const plugin = {
  meta: { name: "local" },
  rules: {
    "import-boundary": importBoundary,
    "no-comments": noComments,
    "outside-source": outsideSource,
    "require-module": requireModule,
    "test-discipline": testDiscipline,
    "typescript-only": typescriptOnly,
  },
};

export default plugin;
