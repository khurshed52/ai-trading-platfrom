
# TradePro — AI-Powered Trading Platform

A full-stack FinTech project combining modern trading interfaces,
financial account management, and AI-powered assistance.

[![Live Demo](https://img.shields.io/badge/Live_Demo-000000?style=for-the-badge&logo=vercel)](https://ai-trading-platfrom.vercel.app/)
[![Portfolio](https://img.shields.io/badge/Portfolio-2563EB?style=for-the-badge)](https://www.khurshedkhan.dev/)

## Overview

TradePro is an independently developed project that demonstrates
my experience in FinTech, frontend architecture, full-stack
development, and artificial intelligence integration.

## Technology Stack

![Next.js](https://img.shields.io/badge/Next.js-000000?style=flat-square&logo=nextdotjs)
![React](https://img.shields.io/badge/React-20232A?style=flat-square&logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-339933?style=flat-square&logo=nodedotjs&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Gemini](https://img.shields.io/badge/Google_Gemini-4285F4?style=flat-square&logo=googlegemini&logoColor=white)

| Layer | Technologies |
|---|---|
| Frontend | Next.js 16, React 19, TypeScript |
| UI | Ant Design, Tailwind CSS, Recharts |
| State Management | Zustand, TanStack Query |
| Forms & Validation | React Hook Form, Zod |
| Backend | Node.js, Express.js, REST APIs |
| Database | PostgreSQL |
| AI Integration | Google Gemini, RAG, Function Calling |
| Testing | Playwright, ESLint |

## AI Integration

- Google Gemini integration
- Retrieval-Augmented Generation (RAG)
- LLM function calling
- AI agents and agentic workflows (in development)


## System Architecture

```mermaid
flowchart TD
    A[Next.js / React / TypeScript] --> B[Zustand / TanStack Query]
    B --> C[Node.js / Express REST APIs]
    C --> D[(PostgreSQL)]
    C --> E[AI Integration Layer]
    E --> F[Google Gemini]
    E --> G[RAG]
    E --> H[Function Calling]
    E -.-> I[AI Agents - In Development]
```


## Getting Started

Clone the frontend repository:

```bash
git clone https://github.com/khurshed52/ai-trading-platfrom.git
cd ai-trading-platfrom
npm install
npm run dev
```

Open http://localhost:3000 in your browser.

Backend services and environment configuration are required
for full application functionality.

## Testing

```bash
npm run lint
npm run test:login
npm run test:transfer
npm run test:notifications
npm run test:profile
```

## Roadmap

- AI agents and agentic workflows
- Enhanced AI-powered financial assistance

## Author

**Khurshed Khan**

Senior Frontend & Full-Stack Developer | 9+ Years of Experience

FinTech | Forex | UAE Government | AI Integration

- [Portfolio](https://www.khurshedkhan.dev/)
- [GitHub](https://github.com/khurshed52)
- [Live Demo](https://ai-trading-platfrom.vercel.app/)
