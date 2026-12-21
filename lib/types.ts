/**
 * Closed vocabulary for `Project.techStack`. Related-project ranking matches tech by
 * exact string, so a spelling variant ("NextJS" vs "Next.js") would silently stop two
 * projects from counting as related. Adding a project with new tech means adding it
 * here first — that friction is the point.
 */
export type TechName =
  | "Auth0"
  | "AWS CloudWatch"
  | "AWS Fargate"
  | "AWS S3"
  | "Bun"
  | "Celery"
  | "Chrome Extensions API"
  | "Claude"
  | "Cohere"
  | "Docker"
  | "Firebase"
  | "Flask"
  | "Flutter"
  | "Google Gemini API"
  | "GPT-3.5"
  | "Grafana"
  | "Hono"
  | "JinaAI"
  | "K-Means"
  | "LangChain"
  | "LaTeX"
  | "LLM APIs"
  | "LLMs"
  | "Manifest V3"
  | "MySQL"
  | "n8n"
  | "Next.js"
  | "Node.js"
  | "pgvector"
  | "PHP"
  | "PostgreSQL"
  | "Prometheus"
  | "Prototyping"
  | "Python"
  | "RabbitMQ"
  | "React"
  | "Redis"
  | "REST API"
  | "Semantic Matching"
  | "Semantic Search"
  | "SQL"
  | "Stencil.js"
  | "Supabase"
  | "Team Leadership"
  | "Twilio"
  | "TypeScript"
  | "VAPI";

export interface ProjectMetric {
  label: string;
  value: string;
}

/** One measured change, drawn as a before/after bar pair on the case study. Seconds. */
export interface BeforeAfter {
  label: string;
  before: number;
  after: number;
  /** Shown instead of the number when the measurement was a range, e.g. "9–11 s". */
  beforeText?: string;
  afterText?: string;
}

export interface Project {
  slug: string;
  name: string;
  summary: string;
  description: string;
  techStack: TechName[];
  metrics?: ProjectMetric[];
  beforeAfter?: BeforeAfter[];
  architecture?: string;
  story?: string;
  github?: string;
  demo?: string;
  featured?: boolean;
  date: string;
}

export type Severity = "minor" | "major" | "critical";
export type FailureCategory = "bug" | "decision" | "architecture";

export interface PostMortem {
  whatHappened: string;
  rootCause: string;
  theFix: string;
  whatILearned: string;
}

export interface Failure {
  slug: string;
  title: string;
  date: string;
  severity: Severity;
  category: FailureCategory;
  description: string;
  postMortem: PostMortem;
}

export interface ChangelogEntry {
  date: string;
  role: string;
  place: string;
  description: string;
}

export interface Experience {
  role: string;
  company: string;
  dates: string;
  projectName: string;
  summary: string;
  techStack: string[];
  bullets: string[];
}

export interface EducationEntry {
  institution: string;
  degree: string;
  gradDate: string;
  gpa: string;
}

export interface Contact {
  email: string;
  github: string;
  linkedin: string;
  location: string;
}

export interface About {
  name: string;
  /** The home page's "Now" panel. */
  now: { title: string; detail: string };
  bio: string[];
  currentlyExploring: string[];
  contact: Contact;
  education: EducationEntry[];
}

export type SkillBucket = {
  label: string;
  items: string[];
};
