const rule = {
  meta: {
    type: "problem",
    schema: [],
    messages: { forbidden: "Only TypeScript source files are allowed here." },
  },
  create(context) {
    return {
      Program(node) {
        context.report({ node, messageId: "forbidden" });
      },
    };
  },
};

export default rule;
