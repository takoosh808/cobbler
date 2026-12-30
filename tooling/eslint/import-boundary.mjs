import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../..", import.meta.url));
const sourceRoots = ["app", "src", "tests", "supabase", "node_modules"];
const testOnlyTargets = ["tooling", "next.config"];
const moduleLoaders = new Set(["module", "node:module"]);

function firstSegment(filename) {
  return path.relative(root, filename).split(path.sep)[0];
}

function isAllowed(filename, specifier) {
  if (/[\\%!]/.test(specifier) || /^(\/|#|file:|data:|https?:)/.test(specifier)) {
    return false;
  }
  const segments = specifier.split("/");
  const relative = segments[0] === "." || segments[0] === "..";
  if (!relative) {
    return !segments.includes("..") && !segments.includes(".");
  }
  const target = firstSegment(
    path.resolve(path.dirname(filename), specifier.split("?")[0]),
  );
  if (sourceRoots.includes(target)) {
    return true;
  }
  return firstSegment(filename) === "tests" && testOnlyTargets.includes(target);
}

function literalValue(node) {
  if (node?.type === "Literal" && typeof node.value === "string") {
    return node.value;
  }
  if (node?.type === "TemplateLiteral" && node.expressions.length === 0) {
    return node.quasis[0].value.cooked;
  }
  return undefined;
}

function isImportMetaUrl(node) {
  return (
    node?.type === "MemberExpression" &&
    node.object.type === "MetaProperty" &&
    node.property.name === "url"
  );
}

const rule = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      outside:
        "'{{specifier}}' resolves outside app/, src/, tests/, supabase/ and node_modules.",
      dynamic: "Module specifiers must be string literals.",
      indirect: "Indirect module loading is not allowed.",
    },
  },
  create(context) {
    function checkSpecifier(node, specifier) {
      if (!isAllowed(context.filename, specifier)) {
        context.report({ node, messageId: "outside", data: { specifier } });
      }
    }

    function check(node) {
      const specifier = literalValue(node);
      if (specifier === undefined) {
        context.report({ node, messageId: "dynamic" });
        return;
      }
      checkSpecifier(node, specifier);
    }

    function checkStatic(node) {
      if (!node.source) {
        return;
      }
      if (moduleLoaders.has(node.source.value)) {
        context.report({ node, messageId: "indirect" });
      }
      check(node.source);
    }

    if (context.sourceCode.ast.type === "StyleSheet") {
      return {
        Url(node) {
          if (!/^(data:|https:|\/|#)/.test(node.value)) {
            checkSpecifier(node, `./${node.value}`);
          }
        },
        "Atrule[name=import] > AtrulePrelude > String"(node) {
          const value = node.value;
          checkSpecifier(
            node,
            /^(\.|\/|[a-z]+:)/.test(value) ? value : `./${value}`,
          );
        },
      };
    }

    return {
      ImportDeclaration: checkStatic,
      ExportAllDeclaration: checkStatic,
      ExportNamedDeclaration: checkStatic,
      ImportExpression(node) {
        check(node.source);
      },
      TSImportType(node) {
        check(node.source ?? node.argument?.literal ?? node.argument);
      },
      TSExternalModuleReference(node) {
        check(node.expression);
      },
      NewExpression(node) {
        if (node.callee.name === "URL" && isImportMetaUrl(node.arguments[1])) {
          check(node.arguments[0]);
        }
      },
      Identifier(node) {
        if (node.name !== "require") {
          return;
        }
        const { parent } = node;
        if (parent.type === "CallExpression" && parent.callee === node) {
          check(parent.arguments[0]);
          return;
        }
        context.report({ node, messageId: "indirect" });
      },
      "MemberExpression > Identifier.property[name=getBuiltinModule]"(node) {
        context.report({ node, messageId: "indirect" });
      },
    };
  },
};

export default rule;
