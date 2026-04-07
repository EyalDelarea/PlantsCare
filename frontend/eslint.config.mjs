import coreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

const eslintConfig = [
  ...coreWebVitals,
  ...nextTypescript,
  {
    settings: {
      react: { version: "19" },
    },
    rules: {
      "@next/next/no-img-element": "off",
      // These react-hooks rules were introduced in eslint-plugin-react-hooks 6.x
      // and were not enforced in the previous Next.js version. Disabling to
      // maintain existing code patterns without requiring immediate refactoring.
      "react-hooks/error-boundaries": "off",
      "react-hooks/set-state-in-effect": "off",
    },
  },
];

export default eslintConfig;
