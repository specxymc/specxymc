# SPECXY SMP

<p align="center">
  <strong>A Unified Minecraft Community Ecosystem</strong>
</p>

<p align="center">
  A centralized platform for the SPECXY SMP Minecraft community, supporting Java Edition and Bedrock Edition players.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Project-SPECXY%20SMP-blueviolet" alt="Project"/>
  <img src="https://img.shields.io/badge/Status-In%20Development-orange" alt="Status"/>
  <img src="https://img.shields.io/badge/Architecture-Monorepo-blue" alt="Architecture"/>
  <img src="https://img.shields.io/badge/License-Proprietary-red" alt="License"/>
</p>

---

## About

**SPECXY SMP** is a centralized web ecosystem designed to manage and support a Minecraft multiplayer community.

The project brings multiple services together under the `specxy.net` domain, providing players, staff members and administrators with a unified experience.

The platform is designed to support both Minecraft Java Edition and Bedrock Edition players.

### Project Goals

- Build a unified platform for the SPECXY SMP community.
- Support Java and Bedrock Edition players.
- Provide centralized player and staff management.
- Create a secure administrative dashboard.
- Implement a complete player support and ticketing system.
- Integrate the Minecraft server with the web ecosystem.
- Maintain a scalable and maintainable codebase.
- Support independent development and deployment of applications.

---

## Platform Applications

| Application | Domain | Description |
|---|---|---|
| Home | `specxy.net` | Main community website |
| Store | `store.specxy.net` | Ranks, packages and purchases |
| Admin | `admin.specxy.net` | Administrative dashboard |
| Support | `support.specxy.net` | Player support and ticket management |
| Staff | `staff.specxy.net` | Public staff profiles and contributions |
| API | `api.specxy.net` | Centralized backend API |

Additional services, including maps, server status, logs and community resources, may be introduced in future development phases.

---

## Technology Stack

### Frontend
- TypeScript
- React
- Vite
- Tailwind CSS

### Backend
- Node.js
- Express.js
- TypeScript
- Socket.IO

### Database
- MongoDB

### Infrastructure
- Debian Linux
- Docker
- Docker Compose
- Caddy
- Cloudflare Tunnel

### Minecraft Integration
- Java
- Paper API
- GeyserMC
- Floodgate
- Minecraft server integration APIs

Technology choices may evolve as the project develops.

---

## Repository Architecture

This repository follows a monorepo architecture.

```text
specxymc/
│
├── apps/
│   ├── home/                 # Main community website
│   ├── store/                # Store application
│   ├── admin/                # Administrative dashboard
│   ├── support/              # Player support portal
│   └── staff/                # Public staff profiles
│
├── backend/
│   └── src/
│       ├── modules/          # Business logic modules
│       ├── routes/           # API routes
│       ├── middleware/       # Authentication and authorization
│       ├── services/         # Shared backend services
│       └── server.ts         # Backend entry point
│
├── packages/
│   ├── ui/                   # Shared UI components
│   ├── auth/                 # Shared authentication utilities
│   ├── shared/               # Shared utilities
│   └── types/                # Shared TypeScript types
│
├── infrastructure/
│   ├── docker/               # Docker configurations
│   ├── caddy/                # Reverse proxy configuration
│   ├── cloudflare/           # Cloudflare configuration
│   └── scripts/              # Deployment and maintenance scripts
│
├── database/
│   └── backups/              # Database backup documentation/scripts
│
├── .github/
│   ├── CODEOWNERS            # Code ownership rules
│   └── PULL_REQUEST_TEMPLATE.md
│
├── docker-compose.yml
├── package.json
├── .gitignore
└── README.md
```

---

## Development Workflow

We follow a feature-branch workflow to maintain code quality and protect production code.

### Main Branches

| Branch | Purpose |
|---|---|
| `main` | Production-ready code |
| `develop` | Integrated development branch |

### Feature Branch Naming

Use descriptive branch names:

```text
feature/admin
feature/support
feature/home
feature/store
feature/staff

fix/authentication
fix/payment-verification

docs/readme
refactor/backend-api
```

### Contribution Workflow

1. Create or switch to an appropriate feature branch.
2. Implement your changes.
3. Test your changes locally.
4. Commit with a meaningful commit message.
5. Push your feature branch.
6. Open a Pull Request targeting `develop`.
7. Get the required review and approval.
8. Merge only after all required checks pass.

Changes intended for production will be promoted from `develop` to `main` through a Pull Request.

**Direct pushes to `main` are not permitted.**

---

## Commit Message Convention

Use clear and consistent commit messages.

Examples:

```text
feat(admin): add dashboard layout
feat(support): implement ticket creation
fix(auth): resolve login validation issue
fix(store): correct payment verification
docs: update project documentation
refactor(api): reorganize backend modules
chore: update dependencies
```

---

## Security Guidelines

- Never commit `.env` files or secrets.
- Never expose database credentials or API keys.
- All administrative operations must be authorized by the backend.
- Implement role-based access control.
- Protect sensitive administrative actions with audit logs.
- Validate all user input on the server.
- Keep production database access private.
- Use secure authentication and session management.

Report security vulnerabilities privately to the project owner instead of publishing exploit details.

---

## Deployment

The initial deployment target is a self-hosted Debian Linux server.

Planned infrastructure:

- Docker-based application deployment.
- Centralized backend API.
- MongoDB database.
- Caddy reverse proxy.
- Cloudflare Tunnel for public web access.
- Automated backups and service monitoring.

Production deployment instructions will be documented as infrastructure is implemented.

---

## Team Collaboration

All contributors are expected to:

- Follow the repository structure.
- Work through feature branches.
- Avoid modifying another application's code without coordination.
- Keep shared packages backward-compatible.
- Write meaningful commit messages.
- Test changes before opening Pull Requests.
- Never push directly to protected production branches.

All contributions are subject to repository review policies.

---

## Project Status

**Current Stage:** Initial Repository Setup

The project is under active development. Applications, backend services and infrastructure will be implemented incrementally.

---

## Ownership

**Project:** SPECXY SMP  
**Repository:** [souviksaha7/specxymc](https://github.com/souviksaha7/specxymc)  
**Domain:** [specxy.net](https://specxy.net)

---

<p align="center">
  <strong>SPECXY SMP — Build. Connect. Play.</strong>
</p>
