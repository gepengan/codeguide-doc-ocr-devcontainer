# Frontend Guideline Document

This document outlines the frontend architecture, design principles, and technologies used in the `codeguide-starter-fullstack` project. It is written in clear, everyday language to help any team member understand how the frontend is set up, why certain choices were made, and how to maintain and extend it.

## 1. Frontend Architecture

### 1.1 Overview
- Framework: **Next.js 15 (App Router)** for file-based routing, server-side rendering (SSR), and API routes.  
- Language: **TypeScript** for type safety, better developer tooling, and reduced runtime errors.  
- UI Library: **Shadcn UI** (built on top of Radix UI and styled with Tailwind CSS) for accessible, customizable components.  

### 1.2 How It Supports Scalability, Maintainability, and Performance
- **Server and Client Components** (Next.js App Router): heavy logic runs on the server, while interactive parts run in the client. This splits the work, reduces bundle size, and improves load times.  
- **TypeScript Everywhere**: catching errors at compile time prevents many bugs, makes refactoring safer, and improves IDE support.  
- **Component-Based Structure**: each UI piece lives in its own folder or file, encouraging reuse and isolating changes.  
- **Incremental Adoption**: you can add more pages, components, or API routes without restructuring the whole app.  

## 2. Design Principles

### 2.1 Key Principles
- **Usability**: Interfaces are simple, predictable, and guide the user step by step (e.g., clear upload forms, status indicators).  
- **Accessibility**: All components follow WAI-ARIA guidelines. Color contrast, keyboard navigation, and screen-reader labels are tested out of the box via Radix UI and Shadcn UI components.  
- **Responsiveness**: The layout adapts to mobile, tablet, and desktop screens using Tailwind’s utility classes and responsive variants.  
- **Consistency**: Consistent spacing, typography, and color usage across the admin dashboard and all modals or forms.  

### 2.2 Applying Principles in UI Design
- Forms and buttons have clear labels and focus states.  
- Tables or lists of documents use zebra-striping and hover states for clarity.  
- Status badges (e.g., Queued, Processing, Completed, Failed) use distinct colors and icons to communicate at a glance.  
- Navigation uses a persistent sidebar or header with clear active states.  

## 3. Styling and Theming

### 3.1 Styling Approach
- **Tailwind CSS**: A utility-first framework configured via `tailwind.config.js`.  
- **CSS Modules or Inline Styles**: For isolated, one-off style overrides in components when needed.  

### 3.2 Theming
- Theme values (colors, spacing, font sizes) are defined in the Tailwind config.  
- You can toggle light/dark mode via a Tailwind plugin and a simple React hook that adds a `class="dark"` to `<html>`.  

### 3.3 Visual Style
- **Overall Style**: Modern flat design—minimal shadows, clear shapes, and a focus on typography and spacing.  
- **Color Palette**:
  - Primary: `#6366F1` (indigo-500)
  - Secondary: `#EC4899` (pink-500)
  - Success: `#22C55E` (green-500)
  - Error: `#EF4444` (red-500)
  - Background: `#F9FAFB` (gray-50)
  - Surface: `#FFFFFF` (white)
  - Text primary: `#111827` (gray-900)
  - Text secondary: `#6B7280` (gray-500)
- **Font**: `Inter, system-ui, -apple-system, BlinkMacSystemFont` for a clean, modern look.  

## 4. Component Structure

### 4.1 Organization
- `/app/`: Contains layouts, pages, and server components.  
- `/components/`: Shared React components (buttons, form inputs, badges, tables).  
- `/lib/`: Utility modules (authentication, API clients, queue helpers).  

### 4.2 Reuse and Maintainability
- **Atomic Components**: Small, focused pieces (e.g., `Input`, `Button`, `Badge`) that can be composed into larger patterns.  
- **Feature Folders**: Components related to a feature (e.g., document upload) live in a subfolder with its own styles and tests.  
- **Clear API**: Each component takes props that fully control its appearance and behavior; no hidden side effects.  

## 5. State Management

### 5.1 Approach
- **Server State**: Fetched via Next.js API routes and managed on the client with **React Query** (or **SWR**) for caching, background refresh, and pagination.  
- **Local State**: Managed with React hooks (`useState`, `useReducer`) inside components for UI interactions (e.g., form inputs, modal open/close).  
- **Global UI State**: Shared via React Context for things like theme mode or authenticated user info.  

### 5.2 Data Flow
1. Components call React Query hooks (`useQuery`, `useMutation`) to fetch document lists or upload files.  
2. Mutations update the cache automatically, triggering UI updates (e.g., new document in list).  
3. Context provides user session data and theme preferences to any component via `useContext`.

## 6. Routing and Navigation

### 6.1 Routing
- **Next.js App Router**: File-based routing inside the `/app` directory produces URLs automatically.  
- **API Routes**: Under `/app/api/documents` for upload, list, and download endpoints.  

### 6.2 Navigation Structure
- **Layouts**: A root layout with a sidebar (or header) containing navigation links to Dashboard, Upload, and Settings.  
- **Link Component**: Uses `next/link` to navigate without full page reloads.  
- **Active States**: Tailwind class toggles indicate the current page.  

## 7. Performance Optimization

### 7.1 Key Strategies
- **Code Splitting**: Next.js automatically splits code per route. For larger components, use dynamic imports (`next/dynamic`).  
- **Image Optimization**: Use `next/image` for built-in resizing, lazy loading, and format selection (WebP, AVIF).  
- **Server Components**: Keep non-interactive logic on the server to reduce client bundle size.  
- **Caching**: React Query caching and HTTP caching headers on API responses.  
- **Asset Minification**: Tailwind CSS purges unused styles in production, and Next.js minifies JS and CSS.  

## 8. Testing and Quality Assurance

### 8.1 Testing Strategy
- **Unit Tests**: Jest + React Testing Library to test individual components and hooks.  
- **Integration Tests**: Test flows like “upload a file and see it appear in the list” using a memory server or mock API.  
- **End-to-End Tests**: Cypress (or Playwright) to automate user journeys in a headless browser.  

### 8.2 Tools and Frameworks
- **Jest**: Fast unit testing and snapshot testing.  
- **React Testing Library**: Encourages testing components as users interact with them.  
- **Cypress**: For full-browser tests of critical flows (login, upload, status polling).  
- **ESLint & Prettier**: Enforce code style and catch common issues before they reach CI.  

## 9. Conclusion and Overall Frontend Summary

This guideline captures the key aspects of our frontend setup:
- A **scalable** and **performant** architecture using Next.js App Router and server components.  
- **Design principles** that emphasize usability, accessibility, and responsiveness.  
- A **modern flat** visual style powered by Tailwind CSS and Shadcn UI components.  
- A **component-based structure** that promotes reuse and maintainability.  
- A clear **state management** strategy using React Query, local hooks, and Context.  
- **File-based routing** and intuitive navigation via Next.js.  
- Rigorous **performance optimizations** and a **testing** approach covering unit, integration, and e2e tiers.

Together, these guidelines ensure that any developer can confidently build, maintain, and extend the admin dashboard for document uploads and OCR processing, while delivering a fast and polished user experience.  

Happy coding!