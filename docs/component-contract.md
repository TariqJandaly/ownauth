# Component contract

Every component in the ownauth registry obeys these five rules. They exist because the
alternative is ten components with ten different ideas about sessions, errors, and navigation.

## 1. Read the client from context, never construct one

```tsx
const { client } = useAuth();   // correct
const client = createAuthClient(); // wrong: creates a second client, second cookie jar
```

`<AuthProvider>` owns the single client instance. `useAuth()` throws outside a provider rather than
silently falling back, so a missing provider is a loud failure at development time.

## 2. Never fetch or navigate on their own

Components receive `redirectTo`, `onSuccess`, `onError`. They call `onSuccess()` and let the host decide
where the user goes. This is what makes the same component usable in the hosted service, in `examples/next-app`,
and inside someone else's router.

## 3. Errors are described, never printed raw

Better Auth returns codes (`INVALID_EMAIL_OR_PASSWORD`), not sentences. Every component passes errors
through `describeAuthError()` from `@ownauth/core`:

```tsx
const { error } = await client.signIn.email({ email, password });
if (error) setMessage(describeAuthError(error).message);
```

An unknown upstream code falls back on HTTP status, and a thrown `fetch` failure becomes "Could not reach
the server". Never `String(error)`.

## 4. Multi-step auth is a state machine, not nested ifs

`nextFlowState()` in `@ownauth/core` owns the transitions:

```
idle → submitting → { awaiting-email-verification | awaiting-two-factor | choosing-organization | authenticated | failed }
```

Illegal events return the current state instead of throwing, so a duplicated submit cannot wedge the UI.
Editorial rule: if you are about to write `if (step === 3)`, add an event instead.

## 5. shadcn primitives only

Layout, inputs, buttons, alerts, cards and OTP inputs all come from `@/components/ui`. No bespoke
form controls, no inline styles, no second design system. Tokens live in `src/styles.css` and the
deployment's brand colour arrives as `--brand`.

---

## Adding a component

1. Write it under `src/components/auth/`, obeying the five rules.
2. Add an entry to `registry.json` with its shadcn `registryDependencies` and internal ones.
3. Render it on `/showcase` so it is visually reviewable.
4. `pnpm registry:build`, then install it into a scratch project to prove it lands.
5. One commit: `feat(ui): <component>`.
