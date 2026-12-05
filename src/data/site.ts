export const profile = {
  name: "Soeuk Bondol",
  role: "Data Scientist & ML Engineer",
  location: "Phnom Penh, Cambodia",
  email: "soeukbondolcc@gmail.com",
  github: "https://github.com/SoeukBondol-ai",
} as const;

export const hero = {
  eyebrow: "Data Scientist · ML Engineer · Phnom Penh",
  title: "Building AI that reads, reasons, and ships.",
  sub: "I'm Soeuk Bondol. I build document AI, RAG agents, and real-time data pipelines.",
} as const;

type Project = {
  title: string;
  kind: string;
  summary: string;
  stack: readonly string[];
  github: string;
  demo?: string;
  featured?: boolean;
};

export const projects: readonly Project[] = [
  {
    title: "KhmerDoc-Ai",
    kind: "Document AI · RAG",
    summary:
      "Layout-aware retrieval that parses Khmer business documents into structured JSON for grounded RAG search, built on KH-FUNSD (APSIPA 2025).",
    stack: ["Python", "Layout analysis", "Vector search"],
    github: "https://github.com/SoeukBondol-ai/KhmerDoc-Ai",
    featured: true,
  },
  {
    title: "Khmer Digit Recognition",
    kind: "Computer Vision",
    summary:
      "LeNet and ResNet CNNs that read handwritten Khmer numerals, with a live drawing demo served through FastAPI.",
    stack: ["PyTorch", "OpenCV", "FastAPI"],
    github: "https://github.com/SoeukBondol-ai/khmer-number-recognition",
    demo: `${import.meta.env.BASE_URL}khmer`,
  },
  {
    title: "Real-Time GDELT Trends",
    kind: "Streaming",
    summary:
      "Streams the global GDELT event feed through Kafka and PySpark into Postgres, orchestrated by Airflow and served by FastAPI.",
    stack: ["Kafka", "PySpark", "Airflow"],
    github: "https://github.com/SoeukBondol-ai/Real-Time-GDELT-Trends-Analytics",
  },
  {
    title: "Stock Streaming Analytics",
    kind: "Streaming",
    summary:
      "Moves live market data through Kafka and PySpark into a Postgres medallion, then serves it via FastAPI to a React dashboard.",
    stack: ["Kafka", "PySpark", "PostgreSQL"],
    github: "https://github.com/SoeukBondol-ai/stock-streaming-analytics",
  },
];

// An illustrative run of the KhmerDoc-Ai pipeline, shown as an agent trace.
export const agentRun = {
  eyebrow: "How I build",
  title: "Agents that read, retrieve, and answer.",
  body: "I build retrieval-augmented agents over real documents. Parse the layout, retrieve the evidence, answer with citations, then measure every step.",
  label: "Example run · KhmerDoc-Ai",
  prompt: "What is the total on this Khmer invoice, and who issued it?",
  steps: [
    { tool: "plan", detail: "Parse layout, find the totals block, answer with sources", ms: 420 },
    { tool: "ocr.layout", detail: "invoice.pdf → 42 fields, 3 tables", ms: 820 },
    { tool: "retrieve", detail: "\"total amount\" · top_k 5 · KH‑FUNSD index", ms: 140 },
    { tool: "llm.answer", detail: "Grounded on 2 passages", ms: 960 },
  ],
  answer: "The total is KHR 1,240,000, issued by the vendor named in the header block.",
  citations: ["p.1 · header", "p.1 · totals"],
} as const;

export const about = {
  lead: "I build AI for messy, real-world data, including the Khmer documents most models can't read.",
  rest: "RAG agents, layout-aware parsing, and streaming pipelines, taken from research paper to production.",
} as const;

export const capabilities: readonly { title: string; items: readonly string[] }[] = [
  {
    title: "Document AI & RAG",
    items: ["LLMs & RAG agents", "Vector search", "Layout-aware parsing", "OCR"],
  },
  {
    title: "Machine learning & vision",
    items: ["PyTorch", "scikit-learn", "OpenCV", "CNNs"],
  },
  {
    title: "Data streaming & MLOps",
    items: ["Kafka & PySpark", "Airflow", "FastAPI & Docker", "PostgreSQL"],
  },
];

export const contact = {
  title: "Let's build something intelligent.",
  sub: "Open to data science roles, ML collaborations, and freelance work. Based in Phnom Penh, available remotely.",
} as const;
