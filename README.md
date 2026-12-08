# FlowForge

**AI-Powered Project & Task Workspace** built with ASP.NET Core 9, Entity Framework Core, SQL Server, and SignalR.

[![.NET 9](https://img.shields.io/badge/.NET-9.0-512BD4?style=flat-square&logo=dotnet)](https://dotnet.microsoft.com/)
[![ASP.NET Core](https://img.shields.io/badge/ASP.NET%20Core-MVC%20%2B%20SignalR-512BD4?style=flat-square)](https://learn.microsoft.com/aspnet/core/)
[![EF Core 9](https://img.shields.io/badge/EF%20Core-9.0%20%2B%20SQL%20Server-CC2927?style=flat-square)](https://learn.microsoft.com/ef/core/)
[![Unit Tests](https://img.shields.io/badge/Unit%20Tests-167%20Passing-2ea44f?style=flat-square)](#testing)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue?style=flat-square)](LICENSE)

> **Live Demo:** [https://flowforge.runasp.net](https://flowforge.runasp.net)

---

## Overview

FlowForge is a modern, full-stack project and task management platform designed around speed, clarity, and team collaboration. Featuring a **Minimal Dark Slate** design system, real-time SignalR board synchronization, automated UTC-normalized recurring reminders, fail-closed role-based access control, and a **Bring Your Own Key (BYOK) AI Task Assistant** with live streaming reasoning and transactional **Preview & Apply**, FlowForge lets teams plan and execute work with full control.

## Screenshots

| Task Workspace & Details Drawer | AI Task Assistant (Preview & Apply) |
| :---: | :---: |
| ![Task Workspace and Details Drawer](release-video/public/captures/real_board_detail.png) | ![AI Task Assistant Preview and Apply](release-video/public/captures/real_ai_preview.png) |

| Projects Workspace | Real-Time Notifications & Reminders |
| :---: | :---: |
| ![Projects Dashboard](release-video/public/captures/real_projects.png) | ![Notifications Popover](release-video/public/captures/real_notifications.png) |

---

## Key Features

### Public Landing Page & Smart Routing
- **Interactive Product Showcase** at `/` (and `/welcome` for signed-in users) highlighting the workspace board and AI Preview & Apply flow.
- **Guest & Auth Routing**: Unauthenticated visitors see the landing page; signed-in users visiting `/` are routed directly into their `/Projects` workspace.

### Minimal Dark Slate Workspace & Real-Time Task Boards
- **Sidebar + Focused Pane Layout**: Quick views (`All Tasks`, `Assigned to Me`, `Scheduled`, `Overdue`), live task search/filtering, collapsible completed items, and a slide-out **Task Details** inspector.
- **Drag-and-Drop Reordering**: Powered by SortableJS with a decimal-based ordering system (`ReorderTaskService`) for low-churn repositioning within and across sections.
- **Rich Task Lifecycle**: Section organization, status tracking (`Pending`, `In_Progress`, `Completed`), assignees, descriptions, and inline scheduling.
- **Live SignalR Board Sync**: Connected project members join scoped SignalR groups (`project-{projectId}`) on `NotificationHub` to receive instant `BoardChanged` updates across sessions.

### AI Task Assistant (BYOK, Streaming Reasoning & Preview/Apply)
- **Bring Your Own Key (BYOK)**: Each user configures their own provider and API key in **AI Settings** (`/AI/Settings`) with support for:
  - **OpenRouter**
  - **OpenAI**
  - **Google Gemini**
  - **Anthropic** (Claude Messages API)
  - **Custom OpenAI-compatible HTTPS endpoints**
- **Encrypted Credential Storage**: Personal API keys are encrypted via ASP.NET Core Data Protection (`DataProtectionApiKeyProtector`) backed by a SQL Server key ring (`DataProtectionKeys`), stored with only a masked key hint and never returned in plaintext.
- **Live Model Discovery & Connection Testing**: Fetch live available models for your key (`/AI/Settings/Models`), search/filter models in-app, and verify connectivity (`/AI/Settings/Test`).
- **SSRF-Protected Outbound HTTP**: `AiEndpointValidator` enforces HTTPS-only custom endpoints, disables automatic redirects, and blocks localhost, internal hostnames, and private/loopback/reserved IP ranges at both URL validation and socket connection time (`SocketsHttpHandler.ConnectCallback`).
- **SSE Streaming Reasoning**: `/AI/PreviewStream` streams live reasoning updates via Server-Sent Events, using `StreamingThinkTagParser` and `ReasoningOverviewSanitizer` to surface concise planning progress without leaking raw prompt or JSON schema internals.
- **Opt-In Preview & Transactional Apply**: Multi-turn conversational planning proposes structured creates, edits, deletions, assignees, due dates, and recurring schedules as a selectable diff (with deletions unchecked by default) and applies selected operations atomically (`/AI/Apply`).

### Automated Scheduled & Recurring Reminders
- **UTC-Normalized Scheduling**: Schedule one-off or recurring tasks (`1`, `7`, `14`, or `30` day intervals) with quick presets in the Task Details drawer.
- **Atomic Background Worker**: `ScheduledTaskHostedService` polls due tasks every 60 seconds, atomically claims reminders in a SQL transaction (`LastRemindedScheduleAt`) to prevent duplicates, advances recurring schedules (`ReminderCalculator`), creates `REMINDER` notifications, and pushes real-time SignalR alerts.

### Team Collaboration & Notifications
- **Project Visibility & Access**: Create `Public` or `Private` projects, invite collaborators, manage join requests, and assign roles (`Creator`, `Moderator`, `Member`).
- **Real-Time Notifications**: SignalR-delivered notifications with a compact navbar popover (`All` / `Unread` filters, mark all read, clear) and a dedicated full notifications view.

### Security & Hardening
- **Authentication & Account Management**: ASP.NET Core Identity with email confirmation, password recovery, email change verification, and SMTP email delivery (`EmailService`).
- **Fail-Closed Authorization**: Global `FallbackPolicy` requiring authentication, plus `ProjectAccessGuard` enforcing strict accepted-member, manager (`Creator`/`Moderator`), and `Creator`-only checks across services, controllers, and SignalR hubs.
- **CSRF & API Error Hardening**: Global `AutoValidateAntiforgeryTokenAttribute` on POST actions, JSON-aware `401`/`403` responses for API/AJAX requests, and centralized exception middleware (`ExceptionHandlingMiddleware`).

---

## Architecture & Project Structure

```text
FlowForge/
├── FlowForge.Core/            # Domain entities, DTOs, enums, SignalR hub, service contracts & business logic
│   ├── Domain/                # Entities (Project, ProjectSection, ProjectTask, ProjectMember, Notification, UserAiSettings)
│   ├── DTO/                   # Request/response models, board view models, AI preview & BYOK DTOs
│   ├── Enums/                 # AiProvider, AiAction, ProjectRole, ProjectTaskStatus, ProjectVisibility, NotificationType
│   ├── Hubs/                  # NotificationHub (real-time notifications & project board sync groups)
│   ├── ServiceContracts/      # Service interfaces (IAIService, IUserAiSettingsService, ITaskService, etc.)
│   └── Services/              # AIService, UserAiSettingsService, AiEndpointValidator, StreamingThinkTagParser,
│                              # ReasoningOverviewSanitizer, ReminderCalculator, ProjectAccessGuard, ReorderTaskService, etc.
├── FlowForge.Infrastructure/  # EF Core persistence, migrations, repositories & background services
│   ├── DatabaseContext/       # ApplicationDbContext (Identity + domain tables + DataProtectionKeys)
│   ├── Migrations/            # EF Core schema migrations
│   ├── Repositories/          # SQL Server repository implementations
│   └── Services/              # DataProtectionApiKeyProtector, ScheduledTaskHostedService
├── FlowForge.UI/              # ASP.NET Core MVC web app, Razor views, middleware & client-side assets
│   ├── Controllers/           # Home, Projects, Sections, Tasks, ProjectMembers, Notification, Account, AI, Errors
│   ├── Middleware/            # ExceptionHandlingMiddleware (HTML + JSON API error handling)
│   ├── Views/                 # Razor views (Landing page, Projects, Task Board, AI Settings, Account, Notifications)
│   └── wwwroot/               # Minimal Dark Slate CSS (StyleSheet.css, landing.css), SVG branding & JS modules
├── FlowForge.ServiceTests/    # xUnit test suite covering services, AI, BYOK, SSRF, reminders, ordering & permissions
└── release-video/             # Remotion 60fps FlowForge v2 release trailer & Python audio synthesizer
```

---

## Tech Stack

- **Backend**: .NET 9.0, ASP.NET Core MVC, Entity Framework Core 9, Microsoft SQL Server, ASP.NET Core Identity, ASP.NET Core Data Protection (SQL-backed key ring), SignalR, Serilog
- **Frontend**: Razor Views, Minimal Dark Slate CSS (`StyleSheet.css`, `landing.css`), Bootstrap 5.3, Vanilla ES JavaScript (`fetch` + SSE), SortableJS 1.15, SignalR JS Client, Font Awesome, Inter typography
- **Testing**: xUnit 2.9, Moq, FluentAssertions, AutoFixture, Coverlet
- **Deployment & Media**: Docker & Docker Compose, startup EF Core auto-migration, Remotion 4 + React 18 + TypeScript (`release-video/`)

---

## Getting Started

### Prerequisites
- [.NET 9 SDK](https://dotnet.microsoft.com/download/dotnet/9.0)
- Microsoft SQL Server (LocalDB, SQL Server Express/Developer, or a SQL Server container)
- *(Optional)* SMTP server credentials for email verification and password reset flows

### 1. Clone the Repository
```bash
git clone https://github.com/AhmedSalaah0/FlowForge.git
cd FlowForge
```

### 2. Configure Secrets & Connection String
FlowForge reads configuration from `FlowForge.UI/appsettings.json`, .NET User Secrets, and environment variables.

Using .NET User Secrets for local development:
```bash
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Server=localhost;Database=FlowForge;Trusted_Connection=True;TrustServerCertificate=True;MultipleActiveResultSets=True;" --project FlowForge.UI
dotnet user-secrets set "EmailSettings:SmtpServer" "smtp.example.com" --project FlowForge.UI
dotnet user-secrets set "EmailSettings:Port" "587" --project FlowForge.UI
dotnet user-secrets set "EmailSettings:SenderName" "FlowForge" --project FlowForge.UI
dotnet user-secrets set "EmailSettings:SenderEmail" "noreply@example.com" --project FlowForge.UI
dotnet user-secrets set "EmailSettings:Username" "noreply@example.com" --project FlowForge.UI
dotnet user-secrets set "EmailSettings:Password" "YOUR_SMTP_PASSWORD" --project FlowForge.UI
```

#### Useful Configuration Options
| Key / Environment Variable | Description | Default |
| --- | --- | --- |
| `ConnectionStrings__DefaultConnection` | SQL Server connection string | Local SQL Server (`FlowForge`) |
| `DB_USER` / `DB_PASSWORD` | Optional SQL auth credentials injected into `DefaultConnection` at startup | *(unset — uses connection string as-is)* |
| `Database__AutoMigrateOnStartup` | Automatically applies pending EF Core migrations on startup (fails fast on error) | `true` |
| `EmailSettings__*` | SMTP configuration (`SmtpServer`, `Port`, `SenderName`, `SenderEmail`, `Username`, `Password`) | Placeholders in `appsettings.json` |
| `OpenRouter__MaxTokens` / `TimeoutSeconds` / `ReasoningEffort` | Optional server-side AI request limits and timeout tuning | `8192` / `120` / `null` |

> **Note on AI Setup:** FlowForge uses per-user **BYOK** credentials. After registering and signing in, open **Profile → AI Settings** (`/AI/Settings`), pick your provider, paste your API key, load/select a model, and save.

### 3. Run Locally
Pending EF Core migrations are applied automatically on startup by default:
```bash
dotnet run --project FlowForge.UI
```
Then open `https://localhost:7180` or `http://localhost:5120`.

### 4. Run with Docker
Supply your database and SMTP settings via environment variables (see `docker-compose.yml`), then build and run:
```bash
docker compose up --build
```
The container exposes HTTP on port `8080` and HTTPS on port `8081`.

---

## Testing

Run the full unit test suite with:
```bash
dotnet test
```

The test project (`FlowForge.ServiceTests`) uses **xUnit**, **Moq**, **FluentAssertions**, and **AutoFixture** and currently passes **167 tests** across 8 test suites:

- `AIServiceTests` — multi-provider execution, SSE streaming reasoning & overview sanitization, Preview/Apply validation, multi-turn history, and live model discovery
- `UserAiSettingsServiceTests` — encrypted BYOK persistence, key hints, provider presets, and credential resolution
- `AiEndpointValidatorTests` — HTTPS enforcement, endpoint normalization, and SSRF IP/hostname blocking
- `ScheduledReminderTests` — UTC normalization, due evaluation, recurring interval advancement, and recipient resolution
- `TaskPermissionTests` — fail-closed role and membership checks for task operations
- `ReorderTaskServiceTests` — decimal ordering calculations and move validation
- `ProjectServiceTest` & `ProjectMemberServiceTest` — project CRUD, visibility, memberships, and join requests

---

## Release Video (`release-video/`)

The `release-video/` workspace contains the 60fps Remotion project and Python audio score synthesizer used to produce the FlowForge v2 release trailer:

```bash
cd release-video
npm install
npm run dev    # Preview in Remotion Studio
npm run build  # Render out/FlowForge-V2-Release-Trailer.mp4
```

---

## License

This project is licensed under the MIT License — see [LICENSE](LICENSE) for details.
