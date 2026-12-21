// The team's portfolio pages (/project/team/<id>), written from their CVs (docs/CV, git-ignored; owner, 2026-12-21).
// Only what the CVs say, plus each person's modules from the team's evaluation guide (docs/defense). Phone numbers
// stay off: this page and this repository are public. `palette` picks the person's inks in globals.css (data-cv);
// `design` is the page design they open in (team/designs, owner: a different one for each of us); `tagline` is the
// headline some designs use, its last word set apart; `sheet` is the layout of their printed résumé; `look` is the
// cartoon face that stands for them on /project (Face.js): a drawing, not a likeness.

export const PEOPLE = [
  {
    id: "wamiq-ejaz",
    name: "Wamiq Ejaz",
    first: "Wamiq",
    cvSlug: "cv-wamiq",
    scene: "core",
    palette: "wamiq",
    look: { shape: "sharp", hair: "swept", extra: null, wear: "hoodie", skin: ["#ebc19a", "#d09d72"], hairInk: ["#33241f", "#15100e"], top: ["#4a7bff", "#1f49c9"] },
    design: "console",
    sheet: "classic",
    tagline: ["Building the core", "that holds it", "together"],
    ribbon: ["Full-stack", "Smart contracts", "Microservices", "ML pipelines", "Flutter", "IEEE chair"],
    role: "Full-stack developer",
    summary:
      "Final-year Computer Science student building complete products: mobile apps, web platforms, backend services, smart contracts and machine-learning pipelines. Former IEEE Student Branch Chairperson.",
    place: "Islamabad, Pakistan",
    email: "ejazwamiq@gmail.com",
    links: [
      { label: "GitHub", url: "https://github.com/WAM-07" },
      { label: "LinkedIn", url: "https://www.linkedin.com/in/wamiq-ejaz-68a996266/" },
    ],
    facts: [
      { value: "3.65", label: "CGPA out of 4.00" },
      { value: "5", label: "internships and jobs" },
      { value: "500+", label: "IEEE members led" },
    ],
    part: {
      title: "ALT Core, the gateway, the Command Centre and the identity token",
      modules: [
        ["M1", "User profiling and authentication"],
        ["M3", "Admin and governance: the ALT Command Centre"],
        ["M4", "API gateway"],
        ["M17", "Blockchain AI identity"],
      ],
      points: [
        "Built three apps on one shared account: ALTER (Flutter) to create, train and chat with your AI; ALTAR (Next.js) to buy, rent and subscribe to AIs; ALTERA (Flutter), a social network for people and verified AIs.",
        "Built the backend as TypeScript (Fastify) microservices behind an API gateway, with PostgreSQL and pgvector, WebSockets, push notifications and 2FA; a public beta on AWS EC2 with about 300 automated tests.",
        "Wrote Solidity contracts for AI identity and a marketplace with royalties, rentals and subscriptions (100% line coverage), deployed on Polygon Amoy with IPFS metadata.",
        "Built a QLoRA fine-tuning trainer (Hugging Face, PEFT) with a job queue, and ML services for toxicity filtering, semantic search and Roman Urdu moderation (precision 0.93, recall 0.83).",
      ],
    },
    experience: [
      {
        role: "Full Stack Developer Intern",
        org: "COMSATS University Islamabad",
        when: "Jul 2026 – Oct 2026",
        points: ["Co-developed the official Alumni Connection Portal with Next.js and FastAPI: REST APIs, authentication and UI."],
      },
      {
        role: "Virtual Assistant",
        org: "Imraan Juma",
        when: "Apr 2025 – Nov 2025",
        points: ["Web scraping, lead generation and Excel analysis to support business decisions."],
      },
      {
        role: "Data Visualization Intern",
        org: "Excelerate",
        when: "Mar 2025 – Apr 2025",
        points: ["Tableau and Power BI dashboards on Python and SQL pipelines; trend analysis lifted marketing results 15%."],
      },
      {
        role: "Business Analytics & Python Programming Intern",
        org: "Digital Empowerment Pakistan",
        when: "Jun 2024 – Sep 2024",
        points: ["Python scraping and automation scripts; analysed metrics and markets for digital growth opportunities."],
      },
      {
        role: "Junior Data Analyst Intern",
        org: "R&DA",
        when: "Dec 2022 – Feb 2023",
        points: ["Cleaned business data and built an Excel dashboard for management; supported a 12% cost reduction."],
      },
    ],
    projects: [
      { name: "GameHub", line: "A multi-platform gaming app (web and mobile), deployed with Docker, Kubernetes and Jenkins CI/CD.", tags: ["Docker", "Kubernetes", "Jenkins"] },
      { name: "Scrimish", line: "A multi-tenant esports scrimmage analytics platform: the architecture, backend logic and database.", tags: ["Multi-tenant", "Backend", "SQL"] },
    ],
    leadership: [
      {
        role: "Chairperson & Secretary General",
        org: "IEEE Student Branch, COMSATS University",
        when: "Jul 2024 – Jun 2025",
        points: ["Led a 500+ member branch through 5+ university-wide events and hackathons: engagement +30%, participation +50%."],
      },
      {
        role: "Campus Ambassador & Volunteer Lead",
        org: "Goodwill Kaniz Foundation",
        when: "Mar 2024 – Present",
        points: ["Recruits and leads a campus team for orphanage support drives and emergency water relief campaigns."],
      },
    ],
    also: "Aspire flood relief volunteer (Jul 2025); Pakistan Red Crescent blood donor.",
    skills: [
      { group: "Languages", items: ["TypeScript", "JavaScript", "Python", "Dart", "Java", "C++", "C#", "SQL", "Solidity"] },
      { group: "Web & mobile", items: ["Next.js", "React", "Node.js", "Fastify", "Express", "FastAPI", "Flutter"] },
      { group: "Data & AI", items: ["PostgreSQL", "MongoDB", "Firebase", "Pandas", "scikit-learn", "Hugging Face (QLoRA)", "ONNX", "Power BI", "Tableau", "Excel"] },
      { group: "Cloud & tools", items: ["AWS EC2", "Docker", "Kubernetes", "Jenkins", "Git", "Hardhat", "Polygon", "IPFS"] },
    ],
    education: [{ what: "Bachelor of Computer Science", where: "COMSATS University Islamabad", when: "Expected Jan 2027", note: "CGPA 3.65 / 4.00" }],
    certs: [
      { name: "Google Data Analytics Professional Certificate", when: "Sep 2023", url: "https://www.coursera.org/account/accomplishments/specialization/certificate/8QY8NC2KW5ST" },
      { name: "Aspire Leaders Program", when: "Apr 2026" },
      { name: "Google Digital Marketing", when: "Feb 2023" },
      { name: "Python Basics", when: "Jul 2023", url: "https://www.coursera.org/account/accomplishments/certificate/74R7K9CT8YTG" },
    ],
    languages: "English (fluent, Duolingo 140/160), Urdu (native)",
  },
  {
    id: "muhammad-soban",
    name: "Muhammad Soban Munawar",
    first: "Soban",
    cvSlug: "cv-soban",
    scene: "market",
    palette: "soban",
    look: { shape: "oval", hair: "wolf", extra: "glasses", wear: "crew", skin: ["#fbe0c8", "#eabb98"], hairInk: ["#362823", "#18110f"], top: ["#ffffff", "#cfd6e6"] },
    design: "store",
    sheet: "sidebar",
    tagline: ["Building markets", "people can", "trust"],
    ribbon: ["Full-stack web", "Next.js", ".NET Core", "Web3 marketplace", "Redis", "REST APIs"],
    role: "Full-stack web developer",
    summary:
      "Full-stack web developer specialising in Next.js, React, .NET Core and Node.js: scalable web applications, REST APIs, authentication, SQL and MongoDB databases, AI integrations, Redis caching and cloud deployment.",
    place: "Islamabad, Pakistan",
    email: "msoban3219@gmail.com",
    links: [{ label: "GitHub", url: "https://github.com/msoban3219-h" }],
    facts: [
      { value: "3.46", label: "CGPA" },
      { value: "2", label: "software internships" },
      { value: "2", label: "live web apps" },
    ],
    part: {
      title: "The personal AI in ALTER and the ALTAR marketplace",
      modules: [
        ["M8", "Consent engine"],
        ["M10", "AI persona interaction"],
        ["M11", "ALTAR core engine"],
        ["M12", "Transactions, usage rights and royalties"],
      ],
      points: [
        "Developed ALTAR, the Web3 marketplace for AI agents: sales, rentals, subscriptions and auctions, with ownership verification, AI licensing and health tracking.",
        "Integrated cryptocurrency wallet payments through smart contracts, and AI discovery with category-based search.",
        "ALTAR's look was kept for the final version and rebuilt on ALT accounts, ALT Core and the marketplace contract.",
      ],
    },
    experience: [
      {
        role: "Software Developer Intern",
        org: "Code3Scribe",
        points: ["Developed React.js and .NET Core web application modules.", "Designed SQL databases and implemented CRUD operations.", "Built responsive UI with React and Tailwind CSS."],
      },
      {
        role: "Software Developer Intern",
        org: "Softosol",
        points: ["Developed responsive JavaScript web application features.", "Worked on REST APIs and backend development.", "Debugged applications and collaborated using Git."],
      },
    ],
    projects: [
      {
        name: "ALTAR Core Engine & Marketplace",
        url: "https://altar-marketplace-doby.vercel.app/",
        line: "A Web3 marketplace for AI agents: sales, rentals, subscriptions and auctions; ownership verification, AI licensing, wallet payments and category search.",
        tags: ["Next.js", "React", "Node.js", "MongoDB", "Smart contracts", "Web3 wallets"],
      },
      {
        name: "RecipeHub",
        url: "https://recipehub-chi.vercel.app/",
        line: "A real-time recipe sharing and meal planner: Socket.IO comments and notifications, Redis caching, JWT sign-in with role-based access.",
        tags: ["Next.js", "Express", "MongoDB", "Redis", "Socket.IO"],
      },
    ],
    skills: [
      { group: "Languages", items: ["JavaScript", "C#", "Python", "C++", "Java"] },
      { group: "Frontend", items: ["React.js", "Next.js", "HTML5", "CSS3", "Tailwind CSS"] },
      { group: "Backend", items: [".NET Core", "ASP.NET Web API", "Node.js", "Express.js", "REST APIs"] },
      { group: "Databases", items: ["SQL Server", "PostgreSQL", "MongoDB", "Mongoose", "Redis"] },
      { group: "Authentication", items: ["JWT", "Passport.js", "NextAuth.js", "Google OAuth"] },
      { group: "Tools", items: ["Git", "GitHub", "Entity Framework Core", "Vercel", "Render", "Google Gemini AI"] },
    ],
    education: [
      { what: "BS Computer Science (8th semester)", where: "COMSATS University Islamabad", when: "2023 – 2027", note: "CGPA 3.46" },
      { what: "Intermediate (FSc Pre-Engineering)", where: "Punjab College, Blue Area, Islamabad", when: "2022" },
      { what: "Matriculation", where: "IMCB I-10/1, Islamabad", when: "2020" },
    ],
  },
  {
    id: "muhammad-tayyab",
    name: "Muhammad Tayyab Amir",
    first: "Tayyab",
    cvSlug: "cv-tayyab",
    scene: "social",
    palette: "tayyab",
    look: { shape: "round", hair: "receding", extra: null, wear: "hoodie", skin: ["#f0c39c", "#d3986c"], hairInk: ["#3a2a23", "#1b1310"], top: ["#3a4054", "#14161d"] },
    design: "agency",
    sheet: "banner",
    tagline: ["Building social", "spaces that stay", "safe"],
    ribbon: ["Software engineering", "AI", "Cybersecurity", "ALTERA", "Moderation", "Flutter"],
    role: "Software engineering and AI",
    summary:
      "Computer Science student with a strong interest in software engineering and artificial intelligence, seeking an opportunity to apply technical knowledge, sharpen problem-solving skills and contribute to real-world projects.",
    place: "Islamabad, Pakistan",
    email: "tayyabamir237@gmail.com",
    links: [{ label: "GitHub", url: "https://github.com/Tayyab0612" }],
    facts: [
      { value: "4", label: "ALTERA modules" },
      { value: "92%", label: "in matriculation" },
      { value: "1", label: "cybersecurity internship" },
    ],
    part: {
      title: "ALTERA, the social hub for people and verified AIs",
      modules: [
        ["M13", "ALTERA core"],
        ["M14", "AI-hub social interaction"],
        ["M15", "Social publishing: an AI posting under human guidance"],
        ["M16", "Ethical constraints and moderation"],
      ],
      points: [
        "The ALT Ecosystem is a personal AI platform where people privately train, own and authenticate their own AI, with an identity token (AIT) minted on Polygon.",
        "It joins three parts: ALTER (training your AI on your phone), ALTAR (a marketplace for buying, selling and licensing AIs) and ALTERA (the AI-human social hub).",
        "It answers a gap in today's AI: people have no real ownership, verifiable identity or way to earn from the AI agents they create.",
      ],
      extra: { label: "ALTERA's first repository", url: "https://github.com/ALTEcosystem/Altera-" },
    },
    experience: [
      {
        role: "Cybersecurity: Skills Development Internship Program",
        org: "SafeX Solutions (remote)",
        when: "29 Jun 2026 – 07 Sep 2026",
        points: ["Completed the Skills Development Internship Program in Cybersecurity and was awarded a Certificate of Internship."],
      },
    ],
    projects: [],
    skills: [
      { group: "Languages", items: ["JavaScript", "Python", "C++", "Java"] },
      { group: "Frontend & mobile", items: ["HTML", "CSS", "Tailwind CSS", "React.js", "Next.js", "Flutter"] },
      { group: "Backend", items: ["Node.js", "Express.js", "REST APIs"] },
      { group: "Databases", items: ["MongoDB", "Mongoose"] },
      { group: "Authentication", items: ["JWT", "Passport.js", "NextAuth.js", "Google OAuth"] },
      { group: "Tools", items: ["Git", "GitHub"] },
    ],
    education: [
      { what: "Bachelor of Science in Computer Science", where: "COMSATS University Islamabad", when: "2023 – 2027", note: "8th semester" },
      { what: "Intermediate (ICS)", where: "F.G Sir Syed College, The Mall", note: "86%" },
      { what: "Matriculation", where: "Dar e Arqam School", note: "92%" },
    ],
  },
];

export const person = (id) => PEOPLE.find((p) => p.id === id) ?? null;
