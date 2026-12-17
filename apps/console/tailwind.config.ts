import base from "@hacado/tailwind-config";
export default {
  ...base,
  content: [
    ...base.content,
    "./src/**/*.{js,ts,jsx,tsx}",
    "../../packages/*/src/**/*.{js,ts,jsx,tsx}",
  ],
};
