const testNames = new Set(["it", "test", "describe", "suite"]);
const disabling = new Set(["only", "skip", "todo", "fixme", "skipIf", "runIf"]);
const aliases = new Set(["xit", "xtest", "xdescribe", "fit", "fdescribe"]);
const sleepGlobals = new Set(["setTimeout", "setInterval"]);
const globalObjects = new Set(["globalThis", "window", "global"]);
const sleepMethods = new Set(["waitForTimeout", "sleep"]);
const sleepModules = new Set(["timers/promises", "node:timers/promises"]);

function nameOf(node) {
  if (node?.type === "Identifier") {
    return node.name;
  }
  return node?.type === "Literal" ? node.value : undefined;
}

function testRoot(node) {
  const path = [];
  let current = node;
  while (current) {
    if (current.type === "MemberExpression") {
      path.unshift(nameOf(current.property));
      current = current.object;
    } else if (current.type === "CallExpression") {
      current = current.callee;
    } else if (current.type === "TaggedTemplateExpression") {
      current = current.tag;
    } else {
      break;
    }
  }
  const root = nameOf(current);
  if (!testNames.has(root)) {
    return undefined;
  }
  return path.includes("describe") || root === "describe" || root === "suite"
    ? "describe"
    : "test";
}

function staticTitle(node) {
  if (node?.type === "Literal" && typeof node.value === "string") {
    return node.value;
  }
  return node?.type === "TemplateLiteral" && node.expressions.length === 0
    ? node.quasis[0].value.cooked
    : undefined;
}

const rule = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      duplicate: "Another {{kind}} here already has the title '{{title}}'.",
      disabled: "Skipped and focused tests are not allowed.",
      sleep: "Fixed sleeps are not allowed. Wait for a result instead.",
    },
  },
  create(context) {
    const scopes = [new Set()];
    const opened = new Set();

    function report(node, messageId, data) {
      context.report({ node, messageId, data });
    }

    function leave(node) {
      if (opened.delete(node)) {
        scopes.pop();
      }
    }

    return {
      ImportDeclaration(node) {
        if (sleepModules.has(node.source.value)) {
          report(node, "sleep");
        }
      },
      MemberExpression(node) {
        const property = nameOf(node.property);
        if (disabling.has(property)) {
          report(node, "disabled");
        }
        if (
          sleepMethods.has(property) ||
          (sleepGlobals.has(property) && globalObjects.has(node.object.name))
        ) {
          report(node, "sleep");
        }
      },
      CallExpression(node) {
        const callee = nameOf(node.callee);
        if (aliases.has(callee)) {
          report(node, "disabled");
        }
        if (sleepGlobals.has(callee)) {
          report(node, "sleep");
        }
        const kind = testRoot(node.callee);
        const title = staticTitle(node.arguments[0]);
        const body = node.arguments.at(-1);
        if (!kind || node.arguments.length < 2) {
          return;
        }
        for (const argument of node.arguments) {
          if (argument.type !== "ObjectExpression") {
            continue;
          }
          if (argument.properties.some((item) => disabling.has(nameOf(item.key)))) {
            report(argument, "disabled");
          }
        }
        if (title !== undefined) {
          const key = `${kind} ${title}`;
          const seen = scopes.at(-1);
          if (seen.has(key)) {
            report(node.arguments[0], "duplicate", { kind, title });
          }
          seen.add(key);
        }
        if (kind === "describe") {
          opened.add(body);
        }
      },
      ArrowFunctionExpression(node) {
        if (opened.has(node)) {
          scopes.push(new Set());
        }
      },
      FunctionExpression(node) {
        if (opened.has(node)) {
          scopes.push(new Set());
        }
      },
      "ArrowFunctionExpression:exit": leave,
      "FunctionExpression:exit": leave,
    };
  },
};

export default rule;
