/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        darkBg: "#090d16",
        brandPurple: "#6366f1",
        brandPink: "#d946ef",
        priorityCritical: "#ef4444",
        priorityHigh: "#f97316",
        priorityMedium: "#eab308",
        priorityLow: "#22c55e",
        priorityInfo: "#3b82f6"
      },
      boxShadow: {
        glow: "0 0 20px rgba(99, 102, 241, 0.15)",
        crimsonGlow: "0 0 20px rgba(239, 68, 68, 0.25)"
      }
    },
  },
  plugins: [],
}
