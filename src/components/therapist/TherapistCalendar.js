"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";

function keyFor(date) {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

export default function TherapistCalendar({ appointments = [] }) {
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selected, setSelected] = useState(() => new Date().getDate());
  const firstDay = (new Date(month.getFullYear(), month.getMonth(), 1).getDay() + 6) % 7;
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const days = [...Array(firstDay).fill(null), ...Array.from({ length: daysInMonth }, (_, index) => index + 1)];
  const appointmentsByDay = useMemo(() => appointments.reduce((map, appointment) => {
    const key = keyFor(new Date(appointment.startsAt));
    map.set(key, [...(map.get(key) || []), appointment]);
    return map;
  }, new Map()), [appointments]);
  const selectedDate = new Date(month.getFullYear(), month.getMonth(), selected);
  const selectedAppointments = appointmentsByDay.get(keyFor(selectedDate)) || [];
  const moveMonth = (amount) => {
    setMonth((current) => new Date(current.getFullYear(), current.getMonth() + amount, 1));
    setSelected(1);
  };

  return <section className="workspace-card therapist-calendar-card">
    <div className="therapist-panel-heading">
      <div><span className="workspace-kicker">YOUR CALENDAR</span><h2>Session calendar</h2></div>
      <CalendarDays size={18}/>
    </div>
    <div className="therapist-calendar-month">
      <button type="button" aria-label="Previous month" onClick={() => moveMonth(-1)}><ChevronLeft size={16}/></button>
      <strong>{month.toLocaleDateString("en", { month: "long", year: "numeric" })}</strong>
      <button type="button" aria-label="Next month" onClick={() => moveMonth(1)}><ChevronRight size={16}/></button>
    </div>
    <div className="therapist-calendar-grid">
      {["M", "T", "W", "T", "F", "S", "S"].map((day, index) => <span className="therapist-calendar-weekday" key={`${day}-${index}`}>{day}</span>)}
      {days.map((day, index) => {
        if (!day) return <span key={`blank-${index}`}/>;
        const count = (appointmentsByDay.get(keyFor(new Date(month.getFullYear(), month.getMonth(), day))) || []).length;
        return <button
          type="button"
          key={day}
          className={`${selected === day ? "is-selected" : ""} ${count ? "has-sessions" : ""}`}
          onClick={() => setSelected(day)}
          aria-label={`${day}, ${count} confirmed session${count === 1 ? "" : "s"}`}
          aria-pressed={selected === day}
        ><span>{day}</span>{count > 0 && <i>{count}</i>}</button>;
      })}
    </div>
    <div className="therapist-calendar-day-heading">
      <strong>{selectedDate.toLocaleDateString("en", { weekday: "long", day: "numeric", month: "long" })}</strong>
      <span>{selectedAppointments.length} session{selectedAppointments.length === 1 ? "" : "s"}</span>
    </div>
    {selectedAppointments.length
      ? <div className="therapist-calendar-list">{selectedAppointments.map((appointment) => <Link className="therapist-calendar-session" href={`/consultation/${appointment.id}`} key={appointment.id}>
        <span><strong>{appointment.patientName}</strong><small>{new Date(appointment.startsAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} · {appointment.durationMinutes} min</small></span>
        <ChevronRight size={14}/>
      </Link>)}</div>
      : <p className="empty-copy therapist-calendar-empty">No confirmed patients on this date.</p>}
  </section>;
}
