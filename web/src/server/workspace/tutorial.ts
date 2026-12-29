export const tutorialReleaseMarker = "tutorial-release-anatomy-v1";
export const predefinedLabsMarker = "tutorial-release-labs-v2";

// Previous starter tutorials are retired when an existing account first opens
// this release. Their records remain available in workspace recovery.
export const retiredTutorialIds = [
  "lab-summit-tutorial",
  "course-summit-tutorial",
  "course-summit-memory",
  "topic-summit-octopus",
  "topic-summit-memory",
  "card-summit-octopus",
  "card-summit-memory",
  "card-summit-octopus-note",
  "card-summit-memory-note",
  "card-summit-octopus-practice",
  "card-summit-memory-practice",
] as const;

// The first tutorial's lab was missed above. The other two are built-in defaults.
export const retiredTutorialLabIds = ["topic-summit-bits", "card-summit-switches"] as const;
export const retiredDefaultLabIds = ["card-gates", "card-bits"] as const;
