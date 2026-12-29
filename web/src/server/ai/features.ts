import { canvasChat } from "../labs/chat";
import { lesson } from "../labs/lesson";
import { sharedChat } from "../sharing/ai";

/** Every AI feature by the `op` in its request. Add new ones here. */
export const features = {
  send: canvasChat,
  lesson,
  shared: sharedChat,
};
export type FeatureName = keyof typeof features;
