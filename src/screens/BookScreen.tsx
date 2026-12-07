import React, { useEffect, useRef, useState } from "react";
import { AppState, ScrollView, View } from "react-native";
import { when } from "../dates";
import { Button, Detail, Head, Hero, Notice, styles } from "../ui";
import type { ScreenProps } from "./types";

const POLL_MS = 10000;

export default function BookScreen({ a, go }: ScreenProps) {
  const [room, setRoom] = useState("Studio A");
  const [at, setAt] = useState("");
  const [lost, setLost] = useState("");
  const agenda = a.agenda;
  const mine = agenda?.bookings ?? [];
  const max = agenda?.maxBookings ?? 3;
  const isFree = (time: string) =>
    Date.parse(time) > Date.now() &&
    !(agenda?.taken ?? []).some((t) => t.room === room && t.at === time) &&
    !mine.some((b) => b.at === time);
  const slots = (agenda?.slots ?? []).filter(isFree);

  // Live availability: re-check every few seconds while this screen is open.
  const poll = useRef(a.refreshAvailability);
  poll.current = a.refreshAvailability;
  useEffect(() => {
    void poll.current();
    const timer = setInterval(() => AppState.currentState === "active" && void poll.current(), POLL_MS);
    return () => clearInterval(timer);
  }, []);

  // If the slot you picked gets taken by someone else, say so instead of failing at "Confirm".
  useEffect(() => {
    if (at && !slots.includes(at)) {
      setLost(`${room} at ${when(at)} was just booked by someone else. Pick another time.`);
      setAt("");
    }
  }, [slots.join(), at, room]);

  const full = mine.length >= max;
  return (
    <>
      <Detail>
        {mine.length} of {max} bookings used. Times update live while this screen is open.
      </Detail>
      {!!lost && <Notice>{lost}</Notice>}
      {!a.online && <Notice>Booking needs a connection. You can still browse times.</Notice>}
      <Head>STUDY ROOM</Head>
      <View style={styles.wrap} accessibilityRole="radiogroup">
        {agenda?.rooms.map((r) => (
          <Button
            key={r}
            selected={r === room}
            title={r}
            onPress={() => {
              setRoom(r);
              setAt("");
              setLost("");
            }}
          />
        ))}
      </View>
      <Head>AVAILABLE TIMES · 1 HOUR EACH</Head>
      <Detail>Shown in your local time.</Detail>
      <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={styles.strip}>
        {slots.map((time) => (
          <Button
            key={time}
            title={when(time)}
            selected={at === time}
            onPress={() => {
              setAt(time);
              setLost("");
            }}
          />
        ))}
      </ScrollView>
      {!slots.length && <Detail>No available times for this room.</Detail>}
      <Hero label="RESERVATION" title={room} detail={at ? when(at) : "Choose an available time above."} />
      {full && <Detail>You already have {max} upcoming bookings. Cancel one on the Agenda screen to book another.</Detail>}
      <Button
        title="Confirm booking"
        primary
        disabled={a.busy || !a.online || !at || full}
        onPress={async () => {
          if (await a.run("/bookings", "POST", { room, at })) {
            setAt("");
            go("Agenda");
          }
        }}
      />
    </>
  );
}
