define([], function() {
  return {
    "ComponentTitle": "Agent instructions review",
    "ScoreLabel": "{0} of {1} checks pass",
    "AllPassMessage": "Every check passes. Test the agent with real prompts before you publish it.",
    "SeeAllChecksLabel": "See all {0} checks",
    "ExpandButtonLabel": "Expand",
    "CollapseButtonLabel": "Collapse",
    "ExpandToFullscreenTitle": "Expand to fullscreen",
    "CollapseToInlineTitle": "Back to inline",
    "LearnMoreLabel": "Learn guidance",
    "StatusPass": "Pass",
    "StatusWarn": "Improve",
    "StatusFail": "Fix",
    "StatsCharacters": "{0} characters",
    "StatsWords": "{0} words",
    "StatsHeadings": "{0} headings",
    "StatsBullets": "{0} bullets",
    "StatsSteps": "{0} numbered steps",
    "EditSectionTitle": "Edit and review again",
    "EditPlaceholder": "Paste the instructions of your agent",
    "ReviewButtonLabel": "Review",
    "EmptyMessage": "Paste the instructions of a declarative agent or a Copilot Studio agent to review them.",
    "TrySampleLabel": "Try a sample",
    "LocalOnlyNote": "Reviewed in your browser. The text is not sent anywhere.",

    "OutputPartTone": "tone",
    "OutputPartFormat": "output format",
    "OutputPartVerbosity": "length",

    "LengthTitle": "Within the 8,000 character limit",
    "LengthPass": "{0} of {1} characters.",
    "LengthWarn": "{0} of {1} characters. Close to the limit, so leave room before adding more.",
    "LengthFail": "{0} characters, over the {1} limit of the manifest. Move detail into skills, not into a knowledge document.",

    "PurposeTitle": "States the purpose of the agent",
    "PurposePass": "The instructions open with what the agent is for.",
    "PurposeWarn": "No purpose at the top. Start with a Purpose section, or a sentence such as \"You are...\" or \"This agent helps...\".",

    "StructureTitle": "Uses Markdown sections",
    "StructurePass": "{0} headings.",
    "StructureWarn": "{0} headings for instructions this long. Group related tasks under #, ## and ### headings.",

    "OutputContractTitle": "Sets tone, length and output format",
    "OutputContractPass": "Tone, length and output format are all specified.",
    "OutputContractWarn": "Missing: {0}. Without them the model guesses, and the answers change from one model to the next.",

    "FallbackTitle": "Says what to do when it can't help",
    "FallbackPass": "Error handling or out of scope behaviour is described.",
    "FallbackWarn": "Nothing says what to do when a tool returns nothing or a request is out of scope.",

    "NamedToolsTitle": "Names tools and knowledge in backticks",
    "NamedToolsPass": "Names in backticks: {0}.",
    "NamedToolsWarn": "Tools or knowledge are mentioned, but none is named in backticks, so the model has to guess which one is meant.",

    "PositiveFramingTitle": "Says what to do, not only what to avoid",
    "PositiveFramingPass": "{0} of {1} lines are prohibitions.",
    "PositiveFramingWarn": "{0} of {1} lines start with don't, never or avoid. Rewrite them as what the agent should do.",

    "ExamplesTitle": "Gives examples for complex tasks",
    "ExamplesPass": "Examples found, or the instructions are simple enough without them.",
    "ExamplesWarn": "Multi-step instructions with no examples. Add two or more, including an edge case.",

    "InstructionsInKnowledgeTitle": "Keeps the instructions in the manifest",
    "InstructionsInKnowledgePass": "No instructions are offloaded to a document.",
    "InstructionsInKnowledgeFail": "The agent is sent to a document for more instructions. Knowledge content is not trusted as instructions and can be blocked or changed at run time."
  }
});
