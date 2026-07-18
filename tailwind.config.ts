import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#101418",
        surface: "#f6f2ea",
        ember: "#b35c2e",
        pine: "#1d4d4f",
        slate: "#53606d",
        gold: "#dcc08c"
      },
      fontFamily: {
        display: ["Georgia", "serif"],
        body: ["'Trebuchet MS'", "sans-serif"]
      },
      boxShadow: {
        panel: "0 20px 45px rgba(16, 20, 24, 0.08)"
      }
    }
  },
  plugins: []
};

export default config;
