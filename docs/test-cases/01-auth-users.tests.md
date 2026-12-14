# M1 — Auth & Users: Test Cases

## Unit tests

### auth.service
| ID | Case | Expected | Req |
|---|---|---|---|
| AUTH-U-01 | login with valid email + password | returns access + refresh tokens, payload has `sub`, `role` | AUTH-1 |
| AUTH-U-02 | login with wrong password | throws `ApiError(401, INVALID_CREDENTIALS)` | AUTH-1 |
| AUTH-U-03 | login with unknown email | same 401 error (no user enumeration) | AUTH-1 |
| AUTH-U-04 | login with deactivated user | throws 403 `USER_INACTIVE` | AUTH-4 |
| AUTH-U-05 | refresh with valid token | new access token issued, old refresh rotated | AUTH-1 |
| AUTH-U-06 | refresh with expired / tampered token | throws 401 | AUTH-1 |
| AUTH-U-07 | refresh for since-deactivated user | throws 401 | AUTH-4 |
| AUTH-U-08 | logout | refresh token revoked; reuse fails | AUTH-2 |
| AUTH-U-09 | password hashing | stored hash ≠ plaintext; bcrypt compare true | AUTH-1 |

### middlewares
| ID | Case | Expected | Req |
|---|---|---|---|
| AUTH-U-10 | `authenticate` with no header | next(401) | NFR-3 |
| AUTH-U-11 | `authenticate` with expired token | next(401 TOKEN_EXPIRED) | NFR-3 |
| AUTH-U-12 | `authenticate` valid token | `req.user` set | NFR-3 |
| AUTH-U-13 | `authorize('ADMIN')` with HOST | next(403) | NFR-3 |
| AUTH-U-14 | `authorize('GUARD','ADMIN')` with ADMIN | next() | NFR-3 |

### user.service / validators
| ID | Case | Expected | Req |
|---|---|---|---|
| AUTH-U-15 | create user with duplicate email | throws 409 `EMAIL_EXISTS` | AUTH-4 |
| AUTH-U-16 | create user schema: invalid email / missing role / invalid role | Zod error | AUTH-5 |
| AUTH-U-17 | deactivate user | `isActive=false`, refresh tokens revoked, audit written | AUTH-4 |
| AUTH-U-18 | user serializer | never includes `passwordHash` | AUTH-5 |

## Integration tests (Supertest + DB)
| ID | Scenario | Steps | Expected | Req |
|---|---|---|---|---|
| AUTH-I-01 | Login happy path | POST `/api/auth/login` valid creds | 200, access token in body, refresh httpOnly cookie | AUTH-1 |
| AUTH-I-02 | Login invalid | wrong password | 401 error envelope | AUTH-1 |
| AUTH-I-03 | `/auth/me` | GET with token | 200 user without passwordHash | AUTH-5 |
| AUTH-I-04 | Refresh flow | POST `/auth/refresh` with cookie | 200 new token; old cookie reuse → 401 | AUTH-1 |
| AUTH-I-05 | Logout | POST `/auth/logout` then refresh | 401 | AUTH-2 |
| AUTH-I-06 | Admin creates user | POST `/api/users` as admin | 201; user can log in | AUTH-4 |
| AUTH-I-07 | Non-admin on `/users` | GET as HOST / GUARD | 403 | NFR-3 |
| AUTH-I-08 | Deactivate | admin deactivates host → host login | 403 USER_INACTIVE | AUTH-4 |
| AUTH-I-09 | Login rate limit | 6 failed logins/min same IP | 6th → 429 | AUTH-7 |
| AUTH-I-10 | Route RBAC matrix | table-driven: every route × every role | allowed roles ≠ 401/403, others 403 | NFR-3 |

## Frontend unit tests
| ID | Case | Expected |
|---|---|---|
| AUTH-FE-01 | LoginPage validation | empty / bad email shows field errors, no request |
| AUTH-FE-02 | Login success (MSW) | redirects by role: GUARD → `/guard`, others → `/` |
| AUTH-FE-03 | `RoleGuard` | HOST visiting `/admin/users` sees 403 page |
| AUTH-FE-04 | apiClient | 401 triggers one refresh + retry; refresh fail → logout |
