import React, { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { ApiError, NetworkError, demo } from "../api";
import { useAuth } from "../auth";
import { DEMO_EMAIL } from "../demoApi";
import { useTheme } from "../theme";
import { Button, Detail, Field, Notice, Title, serif } from "../ui";

const showDemoAccount = demo || process.env.EXPO_PUBLIC_DEMO_ACCOUNT === "1";

export default function Login() {
  const { p } = useTheme();
  const { login, register, notice } = useAuth();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const signingUp = mode === "register";

  async function submit(e = email, pw = password) {
    setError("");
    setBusy(true);
    try {
      if (signingUp) await register(name, e, pw);
      else await login(e, pw);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : err instanceof NetworkError ? "Can't reach the server. Check your connection." : "Something went wrong.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 24, gap: 16, maxWidth: 480, width: "100%", alignSelf: "center" }} keyboardShouldPersistTaps="handled">
        <Text style={{ fontSize: 17, fontWeight: "800", letterSpacing: 2, color: p.brand, marginTop: 24 }} accessibilityRole="header">
          ◉ DAYMARK
        </Text>
        <Title>{signingUp ? "Create your account" : "Welcome back"}</Title>
        <Detail>Your tasks, due dates and study room bookings in one place.</Detail>
        {!!notice && <Notice>{notice}</Notice>}
        {signingUp && <Field label="Name" value={name} onChangeText={setName} autoComplete="name" textContentType="name" maxLength={60} />}
        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
        />
        <Field
          label="Password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete={signingUp ? "new-password" : "current-password"}
          textContentType={signingUp ? "newPassword" : "password"}
          onSubmitEditing={() => void submit()}
        />
        {signingUp && <Detail>At least 8 characters.</Detail>}
        {!!error && <Notice>{error}</Notice>}
        <Button
          title={busy ? "Please wait…" : signingUp ? "Create account" : "Log in"}
          primary
          disabled={busy || !email.trim() || !password || (signingUp && !name.trim())}
          onPress={() => void submit()}
        />
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setMode(signingUp ? "login" : "register");
            setError("");
          }}
          style={{ paddingVertical: 12 }}
        >
          <Text style={{ color: p.brand, fontWeight: "700", textAlign: "center" }}>
            {signingUp ? "Already have an account? Log in" : "New here? Create an account"}
          </Text>
        </Pressable>
        {showDemoAccount && !signingUp && (
          <View style={{ gap: 8, borderTopWidth: 1, borderColor: p.line, paddingTop: 16 }}>
            <Text style={{ fontFamily: serif, fontSize: 20, color: p.ink }}>Just looking?</Text>
            <Detail>
              {demo
                ? "This demo runs entirely on your device. Passwords aren't stored or checked."
                : "Sign in to the shared demo account to see sample data."}
            </Detail>
            <Button
              title="Use the demo account"
              disabled={busy}
              onPress={() => {
                setEmail(DEMO_EMAIL);
                setPassword("daymark-demo");
                void submit(DEMO_EMAIL, "daymark-demo");
              }}
            />
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
