const moduleStatement = /^(Import|Export|TSExport|TSNamespaceExport)/;

function marksModule(node) {
  return (
    moduleStatement.test(node.type) ||
    (node.type === "TSImportEqualsDeclaration" &&
      node.moduleReference.type === "TSExternalModuleReference")
  );
}

const rule = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      forbidden:
        "Every source file must be a module. A script file can redeclare globals.",
    },
  },
  create(context) {
    return {
      Program(node) {
        if (!node.body.some(marksModule)) {
          context.report({ loc: { line: 1, column: 0 }, messageId: "forbidden" });
        }
      },
    };
  },
};

export default rule;
