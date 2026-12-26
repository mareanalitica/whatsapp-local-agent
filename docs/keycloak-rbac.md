# Keycloak RBAC module

One login for every internal system, access decided by group.
Built for an accounting firm, reusable by any business by renaming
the groups.

## The simple rule

- **Realm** is the business. One realm, `empresa`, per deployment.
- **Group** is the department: `/empresa/fiscal`, `/empresa/folha`.
- **Role** is what the department may do: `fiscal`, `folha`, `auditor`.
- **Client** is a system: `internal-apps` for browser UIs behind
  Traefik, `api` for machine-to-machine calls.
- A person goes into **one department group**. Never assign roles to a
  person directly. Moving departments is moving groups.

## Accounting template

Groups and roles created on first boot, from
`infra/keycloak/realm-template.json`:

| Group | Role | Opens |
| --- | --- | --- |
| `/empresa/admin` | `admin` | everything |
| `/empresa/ti` | `ti` | everything internal |
| `/empresa/contabilidade` | `contador` | n8n, evogo |
| `/empresa/fiscal` | `fiscal` | n8n |
| `/empresa/folha` | `folha` | n8n |
| `/empresa/financeiro` | `financeiro` | n8n |
| `/empresa/auditoria` | `auditor` | app (Langfuse), clickhouse |
| `/empresa/clientes` | `cliente` | nothing internal, client portal only |

The matrix lives in one place, the `protected` map in
`scripts/run.sh`. One line per system, listing the groups allowed in.
Everything not listed is denied.

`api` and `webhook` are machine endpoints. They keep their own keys
and never ask for a browser login.

## How a login flows

```
browser -> app.<domain> -> Traefik
  -> oauth2-proxy asks: is there a session, is the group allowed?
  -> no session: redirect to auth.<domain> (Keycloak, OIDC)
  -> Keycloak returns an ID token with the groups claim
  -> group allowed: request passes, with X-Auth-Request-User,
     X-Auth-Request-Email and X-Auth-Request-Groups headers
  -> group not allowed: 403, the system is never reached
```

One session covers every subdomain. Logout once, out everywhere.

## First login and day-to-day

1. Open `auth.<domain>`, sign in to the `empresa` realm as `admin`.
   The temporary password is `KEYCLOAK_REALM_ADMIN_PASSWORD` in Vault.
   Keycloak forces a password change on first login.
2. Create each person, set a temporary password, add them to one
   department group.
3. Turn on MFA for `admin`, `ti` and `financeiro` first: realm
   authentication flow, or per user in Credentials.

The Keycloak master admin is separate: user `admin`, password
`KEYCLOAK_ADMIN_PASSWORD` in Vault. Use it only to manage realms.

## Adapting to another business

Rename the groups in `infra/keycloak/realm-template.json` before the
first boot, and the lines in the `protected` map in `scripts/run.sh`.
A barbershop might have `/empresa/dono`, `/empresa/barbeiros`,
`/empresa/caixa`. The mechanism does not change.

Realm import runs on first boot only. After that, group changes happen
in the Keycloak console, and the template is the record of how the
deployment started. Export the realm from the console to version a
changed template.

## APIs validating tokens themselves

A backend that wants its own check reads the JWT instead of trusting
the proxy headers: issuer `https://auth.<domain>/realms/empresa`,
keys at `/protocol/openid-connect/certs`, audience `internal-apps`,
and the `groups` claim for authorization. Machine callers use the
`api` client with the client credentials grant. Its secret is
`API_CLIENT_SECRET` in Vault.
