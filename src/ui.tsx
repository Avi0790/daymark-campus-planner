import React from "react";
import { Platform, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";
import { useTheme } from "./theme";

export const serif = Platform.select({ ios: "Georgia", android: "serif", default: "Georgia" });

type ButtonProps = {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  selected?: boolean;
  primary?: boolean;
  label?: string; // screen-reader label when the visible text isn't enough
  hint?: string;
};

export function Button({ title, onPress, disabled = false, selected = false, primary = false, label, hint }: ButtonProps) {
  const { p } = useTheme();
  const filled = selected || primary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? title}
      accessibilityHint={hint}
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: filled ? p.brand : p.chip },
        disabled && { opacity: 0.45 },
        pressed && { opacity: 0.75 },
      ]}
    >
      <Text maxFontSizeMultiplier={1.6} style={[styles.buttonText, { color: filled ? p.onBrand : p.brand }]}>
        {title}
      </Text>
    </Pressable>
  );
}

export function Head({ children }: { children: React.ReactNode }) {
  const { p } = useTheme();
  return (
    <Text accessibilityRole="header" style={[styles.label, { color: p.muted }]}>
      {children}
    </Text>
  );
}

export function Title({ children }: { children: React.ReactNode }) {
  const { p } = useTheme();
  return (
    <Text accessibilityRole="header" maxFontSizeMultiplier={1.4} style={[styles.title, { color: p.ink }]}>
      {children}
    </Text>
  );
}

export function Detail({ children }: { children: React.ReactNode }) {
  const { p } = useTheme();
  return <Text style={[styles.detail, { color: p.muted }]}>{children}</Text>;
}

export function Notice({ children }: { children: React.ReactNode }) {
  const { p } = useTheme();
  return (
    <Text accessibilityLiveRegion="polite" accessibilityRole="alert" style={[styles.notice, { color: p.noticeInk, backgroundColor: p.noticeBg }]}>
      {children}
    </Text>
  );
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  const { p } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <Text style={[styles.fieldLabel, { color: p.ink }]}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={p.muted}
        style={[styles.input, { backgroundColor: p.surface, borderColor: p.line, color: p.ink }]}
        {...props}
      />
    </View>
  );
}

export function Hero({ label, title, detail, children }: { label: string; title: string; detail: string; children?: React.ReactNode }) {
  const { p } = useTheme();
  return (
    <View style={[styles.hero, { backgroundColor: p.name === "dark" ? p.accent : p.brand }]} accessible accessibilityLabel={`${label}: ${title}, ${detail}`}>
      <Text style={[styles.heroLabel, { color: p.name === "dark" ? p.brand : "#d8e7be" }]}>{label}</Text>
      <Text style={[styles.heroTitle, { color: p.name === "dark" ? p.ink : "#f7f5eb" }]}>{title}</Text>
      <Text style={[styles.heroDetail, { color: p.name === "dark" ? p.ink : "#e3ecdd" }]}>{detail}</Text>
      {children}
    </View>
  );
}

export const styles = StyleSheet.create({
  button: { minHeight: 44, minWidth: 44, justifyContent: "center", alignItems: "center", paddingHorizontal: 14, borderRadius: 12 },
  buttonText: { fontSize: 14, fontWeight: "600" },
  label: { fontSize: 12, fontWeight: "800", letterSpacing: 1.4 },
  title: { fontSize: 40, fontFamily: serif, marginBottom: 4 },
  detail: { fontSize: 15, lineHeight: 22 },
  notice: { padding: 10, borderRadius: 8, fontSize: 15 },
  fieldLabel: { fontSize: 14, fontWeight: "600" },
  input: { borderWidth: 1, borderRadius: 12, padding: 14, fontSize: 16, minHeight: 48 },
  hero: { padding: 22, borderRadius: 18, gap: 8 },
  heroLabel: { fontWeight: "700", fontSize: 12, letterSpacing: 2 },
  heroTitle: { fontFamily: serif, fontSize: 32 },
  heroDetail: { fontSize: 16 },
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderBottomWidth: 1 },
  rowTitle: { fontSize: 17, flexShrink: 1 },
  grow: { flex: 1 },
  wrap: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  strip: { gap: 8, paddingBottom: 6 },
  spread: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
});
