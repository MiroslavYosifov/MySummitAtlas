export const models = ["gpt-6.2-sol", "gpt-6.3-astra", "gpt-6.1-terra", "gpt-6-luna"] as const;
export type Model = (typeof models)[number];
export const rates = {
  "gpt-6.2-sol": { label: "GPT-6.2 Sol", input: 2, cache: 0.1, output: 10 },
  "gpt-6.3-astra": { label: "GPT-6.3 Astra", input: 8, cache: 0.4, output: 40 },
  "gpt-6.1-terra": { label: "GPT-6.1 Terra", input: 1, cache: 0.05, output: 5 },
  "gpt-6-luna": { label: "GPT-6 Luna", input: 0.1, cache: 0.01, output: 0.5 },
};
export const efforts = ["none", "low", "medium", "high", "xhigh", "max"] as const;
export function allows(m: Model, v: string) {
  return v !== "none" || m === "gpt-6-luna" || m === "gpt-6.1-terra";
}
export type Options = {
  model: Model;
  effort: (typeof efforts)[number];
  attachment?: string;
  image?: string;
  selection?: string;
  stream?: boolean;
  patch?: boolean;
};
export const standard: Options = { model: models[0], effort: "low" };
