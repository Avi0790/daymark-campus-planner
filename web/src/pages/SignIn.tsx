import { useState, type FormEvent } from "react";
import { Button, SegmentedControl, TextField } from "../ui";
import { useAuth } from "../lib/auth";
import { DEMO_EMAIL, DEMO_PASSWORD } from "../demo/seed";

type Mode = "signin" | "register";

export function SignIn() {
  const { signIn, register } = useAuth();
  const [mode, setMode] = useState<Mode>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
      setBusy(false);
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    run(() => (mode === "signin" ? signIn(email, password) : register(name, email, password)));
  }

  return (
    <main id="main" className="signin">
      <div className="signin__intro">
        <p className="brand-mark" aria-hidden="true">
          Daymark
        </p>
        <h1>Plan the day. Book the room.</h1>
        <p className="signin__lede">
          Tasks with due dates and one-hour study room bookings, kept in step with the Daymark mobile app.
        </p>
      </div>
      <form className="signin__form" onSubmit={submit} noValidate aria-labelledby="signin-title">
        <h2 id="signin-title">{mode === "signin" ? "Sign in" : "Create an account"}</h2>
        <SegmentedControl<Mode>
          label="Account"
          value={mode}
          onChange={(m) => {
            setMode(m);
            setError(null);
          }}
          options={[
            { value: "signin", label: "Sign in" },
            { value: "register", label: "New account" },
          ]}
        />
        {mode === "register" && <TextField label="Name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} required />}
        <TextField label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <TextField
          label="Password"
          type="password"
          autoComplete={mode === "signin" ? "current-password" : "new-password"}
          hint={mode === "register" ? "At least 8 characters." : undefined}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <Button type="submit" variant="primary" loading={busy}>
          {mode === "signin" ? "Sign in" : "Create account"}
        </Button>
        {__DEMO__ && (
          <div className="signin__demo">
            <p>This copy of Daymark runs entirely in your browser. Try it with sample data:</p>
            <Button onClick={() => run(() => signIn(DEMO_EMAIL, DEMO_PASSWORD))} disabled={busy}>
              Open the demo account
            </Button>
          </div>
        )}
      </form>
    </main>
  );
}
