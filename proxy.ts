export { refreshSession as proxy } from "./src/shared/supabase/proxy";

export const config = {
  matcher: ["/((?!_next/|.*\\.[^/]*$).*)"],
};
