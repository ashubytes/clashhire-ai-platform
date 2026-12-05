# Database Guide

Status: DRAFT. Not yet validated, migrated, or tested. See "Verification still required".

## Commands

```bash
cp .env.example .env            # then edit placeholders
docker compose up -d            # start PostgreSQL
docker compose ps               # wait until "healthy"
npx prisma validate             # check the schema
npx prisma migrate dev --name init   # create tables + first migration
npx prisma db seed              # add dev data
npx prisma studio               # browse data in the browser
```

Seeding needs this in package.json (and `tsx`, `bcryptjs`, `@types/bcryptjs` as dev dependencies, using versions compatible with your project):

```json
"prisma": { "seed": "tsx prisma/seed.ts" }
```

## Models

| Model | Purpose |
|---|---|
| User | Account. `role` is STUDENT, RECRUITER, or ADMIN. |
| Company | A hiring organization. |
| CompanyMembership | Links a user to a company with a company-level role (OWNER, RECRUITER, VIEWER). |
| Job | A posting owned by a company. Status: DRAFT, PUBLISHED, PAUSED, CLOSED. |
| Application | A student's application to a job. Tracks pipeline stage. |
| CodingRoom | A Coding Clash room with a unique join code, settings, and expiry. |
| RoomParticipant | A user inside a room, with ready state. |
| Match | One game in a room (rooms can have rematches). |
| MatchResult | One player's result in a match. `userId` is null for the AI opponent. |

## Relationships

- User 1-to-many CompanyMembership many-to-1 Company (many-to-many with a role).
- Company 1-to-many Job. Job 1-to-many Application. User 1-to-many Application.
- User 1-to-many CodingRoom (as host). CodingRoom 1-to-many RoomParticipant and Match.
- Match 1-to-many MatchResult.

## Constraints and deletion rules

- Unique: `User.email`, `Company.slug`, `CodingRoom.code`, one membership per (user, company), one application per (job, candidate), one participant per (room, user), one result per (match, user).
- Deleting a Company deletes its memberships, jobs, and applications. Deleting a Job deletes its applications.
- Deleting a User deletes their memberships, applications, hosted rooms, and room participation. Their MatchResult rows are kept with `userId` set to null so match history stays intact. A Job keeps existing if its creator is deleted.
- Deleting a Room deletes its participants, matches, and results.
- Indexes cover common lookups: jobs by company and status, applications by job and status, rooms by status and expiry.

## Authorization note

The schema does not enforce permissions. Server code must still check the user's role, company membership, and room ownership on every action.

## Verification still required

- `npx prisma validate`
- `docker compose up -d` and a healthy status
- `npx prisma migrate dev` against the running database
- `npx prisma db seed`
- A test that creates a duplicate application and confirms it is rejected
