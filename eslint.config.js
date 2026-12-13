import js from "@eslint/js";
import ts from "typescript-eslint";
export default [
  { ignores: ["dist/", "public/"] },
  js.configs.recommended,
  ...ts.configs.recommended,
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "off",
      "no-control-regex": "off",
    },
  },
];
