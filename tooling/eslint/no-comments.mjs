const rule = {
  meta: {
    type: "problem",
    schema: [
      {
        type: "object",
        properties: { shebang: { enum: ["allow", "forbid"] } },
        additionalProperties: false,
      },
    ],
    messages: {
      forbidden: "Comments are not allowed.",
      shebang: "Shebang lines are not allowed here.",
    },
  },
  create(context) {
    const forbidShebang = context.options[0]?.shebang === "forbid";

    return {
      [context.sourceCode.ast.type]() {
        if (forbidShebang && context.sourceCode.text.startsWith("#!")) {
          context.report({ loc: { line: 1, column: 0 }, messageId: "shebang" });
        }
        const comments =
          context.sourceCode.comments ?? context.sourceCode.getAllComments();
        for (const comment of comments) {
          if (comment.type !== "Shebang") {
            context.report({ loc: comment.loc, messageId: "forbidden" });
          }
        }
      },
    };
  },
};

export default rule;
