import { TutorialLesson } from '../types';

export const TRANSLATOR_STARTERS = [
  {
    label: 'Write a polite email',
    text: 'tell my boss i sick today cant come work sorry maybe tomorrow',
  },
  {
    label: 'Simple code help',
    text: 'make python code add 2 number and print total',
  },
  {
    label: 'Explain a confusing letter',
    text: 'explain this bank fee letter to me easy words what do i do',
  },
  {
    label: 'Plan easy dinners',
    text: 'dinner ideas 3 days cheap chicken rice no spicy kids eat',
  },
];

export const CHECKER_STARTERS = {
  code: {
    label: 'Python adding numbers',
    intendedMeaning: 'Add two numbers together and show the final answer on the screen.',
    userAttempt: `a = 5
b = 3
sum = a + b
print("total is", sum`,
  },
  prompt: {
    label: 'Apology message to neighbor',
    intendedMeaning: 'Write a warm, short note apologizing to my neighbor for loud music last night.',
    userAttempt: 'write sorry note neighbor loud music',
  },
};

export const TUTORIAL_LESSONS: TutorialLesson[] = [
  {
    id: 'lesson-clear-goal',
    number: '01',
    title: 'Turn a vague wish into a clear question',
    duration: '3 min',
    focus: 'Everyday asking',
    summary:
      'Learn how adding two small details—who you are asking for, and what shape you want the answer in—turns confusing replies into helpful ones.',
    badExample: 'help with healthy food',
    goodExample:
      'Please suggest 3 simple, low-cost lunch ideas for one person who only has 15 minutes to cook. List the ingredients for each.',
    whyItWorks:
      'Instead of guessing whether you want a diet lecture or a restaurant list, the AI knows how many ideas to give, your budget, and your time limit.',
    practiceMode: 'prompt',
    practicePromptLabel: 'Try writing a clear prompt for this goal:',
    intendedMeaning: 'Get 4 easy stretches I can do at my desk for a stiff neck, explained in simple steps.',
    starterDraft: 'neck hurt desk give stretches',
    hint: 'Try mentioning how many stretches, where you are (at a desk), and that you want simple steps.',
  },
  {
    id: 'lesson-emails',
    number: '02',
    title: 'Ask for polite emails without sounding stiff',
    duration: '4 min',
    focus: 'Messages & email',
    summary:
      'See how naming the person you are writing to and the tone you want helps AI write messages that actually sound like you.',
    badExample: 'email landlord sink broke fix it',
    goodExample:
      'Please write a short, polite email to my landlord letting them know the kitchen sink is leaking slowly underneath. Ask if someone can look at it this week and thank them.',
    whyItWorks:
      'Saying "short, polite" protects you from getting a harsh letter or a long essay. Mentioning the specific problem avoids back-and-forth.',
    practiceMode: 'prompt',
    practicePromptLabel: 'Try rewriting this casual request into a clearer prompt:',
    intendedMeaning: 'Write a friendly, short message to my manager asking to leave 1 hour early on Friday for a dentist appointment.',
    starterDraft: 'tell manager leave early friday dentist',
    hint: 'Include who it is for, the tone (friendly and short), the reason, and the exact day/time.',
  },
  {
    id: 'lesson-code-meaning',
    number: '03',
    title: 'Share your code plus what you meant',
    duration: '5 min',
    focus: 'Simple code',
    summary:
      'You do not need to write perfect code to learn. When you explain your intention in plain words alongside your attempt, AI can gently fix the missing pieces.',
    badExample: 'fix my code',
    goodExample:
      'I want to greet a person by their name in Python. Here is what I wrote: name = input("Name?") print("Hello " name). Can you fix the small mistake and explain it simply?',
    whyItWorks:
      'Even if your code is only 60%–70% right, sharing what you meant lets the coach keep your idea intact and only polish what needs correcting.',
    practiceMode: 'code',
    practicePromptLabel: 'Write a simple Python greeting (even if imperfect — we will coach it):',
    intendedMeaning: 'Ask the user for their name, then print a friendly welcome message using their name.',
    starterDraft: `name = input("What is your name? ")
print("Welcome" + name`,
    hint: 'Don’t worry about tiny punctuation slips! Remember to check your space after "Welcome" and closing parenthesis.',
  },
  {
    id: 'lesson-steer-back',
    number: '04',
    title: 'Guide AI back when it misunderstands you',
    duration: '3 min',
    focus: 'Follow-ups',
    summary:
      'When an answer feels too long, too complicated, or off-topic, you never have to start over. One calm follow-up sentence fixes it.',
    badExample: 'no thats wrong',
    goodExample:
      'Thank you, that is a little too technical for me. Please explain the same idea again using everyday words and a short 3-step checklist.',
    whyItWorks:
      'Saying what felt wrong ("too technical") and what feels better ("everyday words, 3-step checklist") gives clear direction instead of frustration.',
    practiceMode: 'prompt',
    practicePromptLabel: 'Write a calm follow-up asking for a simpler answer:',
    intendedMeaning: 'Tell the AI its last reply about phone storage was too long and confusing, and ask for 3 short plain steps instead.',
    starterDraft: 'too confusing explain phone storage shorter',
    hint: 'Mention politely that the last answer was hard to read and ask for 3 short steps in simple words.',
  },
  {
    id: 'lesson-show-example',
    number: '05',
    title: 'Show one small example of what you like',
    duration: '4 min',
    focus: 'Better results',
    summary:
      'The easiest shortcut for beginners: instead of struggling to describe a style, simply paste one short example and ask AI to match it.',
    badExample: 'summarize my notes nicely',
    goodExample:
      'Please summarize my meeting notes in this exact style — one short sentence for each point:\nExample: "Call Alex on Tuesday to confirm delivery."\nHere are my notes: ...',
    whyItWorks:
      'AI copies patterns wonderfully. One tiny sample teaches tone, length, and layout faster than ten rules.',
    practiceMode: 'prompt',
    practicePromptLabel: 'Write a prompt that asks for a grocery list organized by store section:',
    intendedMeaning: 'Turn a messy list of groceries into a tidy list grouped by section, showing one short example of the format I like.',
    starterDraft: 'sort my grocery list by aisle like Fruit: apples',
    hint: 'Include a clear sample line like "Fruit: apples, bananas" so the AI mirrors that clean format.',
  },
];
