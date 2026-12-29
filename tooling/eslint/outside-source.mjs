const rule = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      forbidden:
        "Code belongs in app/, src/, tests/ or supabase/. Only root config files may live elsewhere.",
    },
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
