# M1 — Auth & User Management

## Scope
Login, JWT sessions, role-based access control, user administration.

## Roles
| Role | Permissions |
|---|---|
| ADMIN | Manage users, rooms, badges, settings; view all reports |
| HOST | Register visitors; book/extend/update/cancel rooms; receive arrival alerts; approve walk-ins |
| GUARD | View expected visitors, verify ID, issue badge, check-in/check-out, create walk-ins |
| Visitor | No login — receives invite with QR / visit ID |

## Requirements
- AUTH-1: Email + password login returns access JWT (short-lived) + refresh token.
- AUTH-2: Logout invalidates refresh token.
- AUTH-3: Every API endpoint enforces role checks (NFR-3).
- AUTH-4: Admin can create, edit, deactivate users and assign roles.
- AUTH-5: User profile: name, email, phone, role.
- AUTH-6 (P3): SSO with Google / Microsoft.
- AUTH-7: Login endpoint rate-limited (NFR-5).

## Entities
**User** — id, name, email, phone, role, passwordHash, isActive, createdAt, updatedAt

## Acceptance criteria
- Non-admin calling `/api/users` gets 403.
- Deactivated user cannot log in; existing tokens rejected on refresh.
