import type { Course, Page, Session } from "./types";

const session = (title: string, focus: string): Session => ({
  title,
  objective: `Explain ${focus} in plain language.`,
  activity: `Try ${focus} on your own device and save what you find.`,
  homework: `Write three sentences about ${focus}.`,
});

const techSessions: Session[] = [
  {
    title: "Session 1: How technology works around us",
    objective: "Explain devices, apps, and the internet in plain language.",
    activity: "Map the tech you used today — and what each tool actually does.",
    homework: "Write three sentences about one tool you want to understand better.",
  },
  {
    title: "Session 2: Files, apps, and everyday digital tools",
    objective: "Organize files and choose the right tool for a task.",
    activity: "Set up a simple folder system and test it on two devices.",
    homework: "Describe what worked and what still feels confusing.",
  },
  {
    title: "Session 3: Safe accounts and smart online habits",
    objective: "Spot risky messages and protect accounts.",
    activity: "Review sample messages and list the warning signs in each one.",
    homework: "Write a short checklist for a safer account.",
  },
  {
    title: "Session 4: Solve a real problem with a tech tool",
    objective: "Use a tool to solve one real, everyday problem.",
    activity: "Build a simple system for homework, an event, or a goal.",
    homework: "Explain your choices and what you would improve next.",
  },
];

export const seedCourses: Course[] = [
  {
    id: "tech",
    letter: "T",
    title: "Intro to Tech Skills",
    category: "Tech Basics",
    desc: "Devices, apps, files, and everyday digital confidence.",
    detail: "Beginner • 4 sessions • $0",
    overview:
      "This course builds everyday tech confidence. Learners explore devices, apps, files, passwords, and safe online habits through small, guided activities.",
    level: "Beginner",
    price: "$0",
    instructor: "Alex — JOI STEM Team",
    meetLink: "https://meet.google.com/lookup/stemlab-tech",
    requirements: ["A smartphone and an internet connection"],
    references: ["Google Digital Garage — digital skills lessons", "Common Sense Education — digital citizenship"],
    sessions: techSessions,
    source: "seed",
  },
  {
    id: "ai",
    letter: "AI",
    title: "AI for Beginners",
    category: "AI",
    desc: "What AI can do, how it guesses, and when to check it.",
    detail: "Beginner • 4 sessions • $0",
    overview:
      "Learn what AI tools can do, how they make guesses from patterns, and how to check their work against trusted sources before you trust an answer.",
    level: "Beginner",
    price: "$0",
    instructor: "Sam — JOI STEM Team",
    meetLink: "https://meet.google.com/lookup/stemlab-ai",
    requirements: ["A smartphone and an internet connection"],
    references: ["Elements of AI — University of Helsinki", "Common Sense Education — AI and the classroom"],
    sessions: [
      session("Session 1: What AI is — and what it is not", "AI and pattern guessing"),
      session("Session 2: Ask a better question", "clear prompts and useful follow-ups"),
      session("Session 3: Check the answer", "source checking"),
      session("Session 4: Use AI for school work", "honest and careful AI use"),
    ],
    source: "seed",
  },
  {
    id: "web",
    letter: "W",
    title: "Build Your First Website",
    category: "Web",
    desc: "Turn a simple idea into a page you can open and share.",
    detail: "Beginner • 4 sessions • $0",
    overview:
      "Plan a simple page, build it with structure and style, test it on a phone and a computer, and keep improving it with feedback.",
    level: "Beginner",
    price: "$0",
    instructor: "Priya — JOI STEM Team",
    meetLink: "https://meet.google.com/lookup/stemlab-web",
    requirements: ["A smartphone and an internet connection", "A free online code editor — no install needed"],
    references: ["MDN Web Docs — learn web development", "W3Schools — HTML and CSS basics"],
    sessions: [
      session("Session 1: Plan one page", "the goal of your page"),
      session("Session 2: Build the structure", "headings, paragraphs and links"),
      session("Session 3: Style and spacing", "readable layout"),
      session("Session 4: Test and share", "testing on a phone and a computer"),
    ],
    source: "seed",
  },
  {
    id: "data",
    letter: "D",
    title: "Data & Everyday Decisions",
    category: "Data",
    desc: "Read charts, spot misleading numbers, and use evidence.",
    detail: "Beginner • 4 sessions • $0",
    overview:
      "Learn to read charts, ask what a number leaves out, compare sources, and use evidence to make clearer everyday choices.",
    level: "Beginner",
    price: "$0",
    instructor: "Maya — JOI STEM Team",
    meetLink: "https://meet.google.com/lookup/stemlab-data",
    requirements: ["A smartphone and an internet connection"],
    references: ["Our World in Data — data guides", "Khan Academy — statistics basics"],
    sessions: [
      session("Session 1: What a chart says", "charts and their parts"),
      session("Session 2: What a number hides", "missing context"),
      session("Session 3: Compare two sources", "source comparison"),
      session("Session 4: Make an evidence-based choice", "decisions from data"),
    ],
    source: "seed",
  },
  {
    id: "cyber",
    letter: "C",
    title: "Cybersecurity Basics for Teens",
    category: "Tech Basics",
    desc: "Recognize scams, protect accounts, and build safer habits.",
    detail: "Beginner • 4 sessions • $0",
    overview:
      "Practice spotting urgent messages, strange links, and requests for private information — then build account habits that are harder to trick.",
    level: "Beginner",
    price: "$0",
    instructor: "Daniel — JOI STEM Team",
    meetLink: "https://meet.google.com/lookup/stemlab-cyber",
    requirements: ["A smartphone and an internet connection"],
    references: ["CISA — cyber safety basics", "Google Safety Center — account security"],
    sessions: [
      session("Session 1: Spot the scam", "scam warning signs"),
      session("Session 2: Strong accounts", "passwords and two-step checks"),
      session("Session 3: Safe links and downloads", "safe browsing"),
      session("Session 4: Build a safety checklist", "personal safety routines"),
    ],
    source: "seed",
  },
  {
    id: "robotics",
    letter: "R",
    title: "Robotics & How Machines Think",
    category: "Robotics",
    desc: "Sensors, instructions, and the logic that helps machines respond.",
    detail: "Beginner • 4 sessions • $0",
    overview:
      "Explore sensors, step-by-step instructions, and the logic that helps machines notice the world and respond to it.",
    level: "Beginner",
    price: "$0",
    instructor: "Noor — JOI STEM Team",
    meetLink: "https://meet.google.com/lookup/stemlab-robotics",
    requirements: ["A smartphone and an internet connection", "A free robot simulator app"],
    references: ["FIRST Robotics — learn and build", "Arduino — starter projects"],
    sessions: [
      session("Session 1: Sensors and input", "sensors and input"),
      session("Session 2: Instructions a machine can follow", "step-by-step instructions"),
      session("Session 3: If this, then that", "simple machine logic"),
      session("Session 4: Design a helpful machine", "designing a simple robot task"),
    ],
    source: "seed",
  },
];

export const labs = [
  {
    id: "lab1",
    num: "01",
    title: "Try AI on Your Device",
    desc: "Ask a free AI tool a question, then check its answer against a trusted source. Compare what it got right and what needs a second look.",
    steps: [
      "Ask one clear question",
      "Save the AI answer",
      "Check it against a trusted source",
      "Note what to trust — and what to verify",
    ],
  },
  {
    id: "lab2",
    num: "02",
    title: "Build a Mini Website",
    desc: "Create one page with a heading, a short paragraph, and a link. Test it on a phone and a computer, then improve the layout.",
    steps: [
      "Write the heading and paragraph",
      "Add one working link",
      "Test it on a phone",
      "Improve spacing and readability",
    ],
  },
  {
    id: "lab3",
    num: "03",
    title: "Spot the Scam",
    desc: "Review sample messages and look for urgent language, strange links, and requests for private information. Explain the warning signs.",
    steps: [
      "Read the message slowly",
      "Circle urgent or strange language",
      "Check the sender and link",
      "Explain the warning signs",
    ],
  },
];

export const pathSteps = [
  { week: "Week 1", title: "Intro to Tech", text: "Build confidence with devices, apps, files, and common tech words.", filter: "Tech Basics" },
  { week: "Week 2", title: "AI", text: "Experiment with AI tools and learn how to use them carefully.", filter: "AI" },
  { week: "Week 3", title: "Website", text: "Plan, build, and polish a first website from an idea.", filter: "Web" },
  { week: "Week 4", title: "Show Your Project", text: "Present your work, explain your choices, and collect feedback.", filter: "All" },
];

export const guidelines = [
  {
    title: "Choosing the Topic",
    items: [
      "Choose a topic in your field of expertise or area of interest.",
      "Prioritise topics that are in high demand or that people genuinely want to learn.",
      "Consider the needs of your local community and the skills that can help them.",
      "Any STEM topic is welcome if it has educational value for the audience.",
      "Practical or emerging topics can introduce participants to new skills and opportunities.",
    ],
  },
  {
    title: "Target Audience and Difficulty",
    items: [
      "Our main audience is beginners, especially high school students.",
      "Learners must follow along with no previous experience or advanced knowledge.",
      "Introduce ideas slowly, from the basics to the more advanced work.",
      "Avoid needless technical complexity. Explain new terms in clear words.",
    ],
  },
  {
    title: "Accessibility and Requirements",
    items: [
      "Keep what learners need to a minimum, so the course is open to more people.",
      "Choose free and accessible websites, apps or platforms for the activities.",
      "A smartphone and an internet connection should be enough.",
      "If a computer, software or extra equipment is needed, list it in the proposal.",
    ],
  },
  {
    title: "Course Structure and Practical Learning",
    items: [
      "Course Overview: a short introduction to the topic and what learners will learn.",
      "Session Breakdown: the topic and learning objectives of each session.",
      "Session Plan: a short note on what each session covers and how you deliver it.",
      "Practical Activities: exercises or demonstrations where learners apply the ideas.",
      "Homework: a small task after each session, so learners can practise alone.",
    ],
  },
  {
    title: "Research and Preparation",
    items: [
      "Support the course with reliable research and educational resources.",
      "Include references and sources for the information you plan to present.",
      "Organise the research by session.",
      "Keep the information accurate, up to date and suitable for beginners.",
      "Prepare the research and the outline before the presentation slides.",
    ],
  },
  {
    title: "JOI Support",
    items: [
      "Help with course planning and organisation.",
      "Design of presentation slides from your research and session outlines.",
      "Promotion and outreach to reach the intended audience.",
      "Guidance with research and preparation when you need it.",
    ],
  },
];

export const guidelineNote =
  "We encourage you to take your time when you select a topic. Our priority is not just to offer courses. We want learning experiences that are accessible, engaging and genuinely useful to participants.";

export const guidelineSignature = "Fazan — Community Lead, JOI";

export const navItems: { id: Page; label: string; icon: string }[] = [
  { id: "home", label: "Home", icon: "⌂" },
  { id: "courses", label: "Courses", icon: "▦" },
  { id: "detail", label: "Course Detail", icon: "▭" },
  { id: "labs", label: "Labs", icon: "◉" },
  { id: "paths", label: "Paths", icon: "↗" },
  { id: "dashboard", label: "Dashboard", icon: "▤" },
  { id: "guidelines", label: "Guidelines", icon: "≡" },
  { id: "instructor", label: "Instructor", icon: "✎" },
];

export const homeworkItems = [
  { key: "tech-3", course: "Tech Skills", text: "Write what worked in your setup", due: "Today" },
  { key: "ai-3", course: "AI", text: "Compare an AI answer with a trusted source", due: "Fri" },
];

export const badges = ["First Step", "Curious Mind", "Safe Explorer", "Week 1 Complete"];
