"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import {
  CalendarDays, CircleHelp, Heart, LayoutDashboard, LogOut, MessageCircle,
  Settings, UserRound, UsersRound,
} from "lucide-react";
import { signOut } from "@/app/actions/auth";

const items = [
  [LayoutDashboard, "Overview", "/therapist"],
  [UsersRound, "New requests", "/therapist#requests"],
  [CalendarDays, "Accepted sessions", "/therapist#sessions"],
  [MessageCircle, "Patient chats", "/messages"],
  [UserRound, "Public profile", "/therapist/profile"],
  [Settings, "Account settings", "/settings"],
];

export default function TherapistSidebar() {
  const pathname = usePathname();
  const [hash, setHash] = useState("");
  useEffect(() => {
    const updateHash = () => setHash(window.location.hash.slice(1));
    updateHash();
    window.addEventListener("hashchange", updateHash);
    return () => window.removeEventListener("hashchange", updateHash);
  }, [pathname]);
  return <aside className="well-sidebar therapist-sidebar">
    <Link className="brand-mark" href="/therapist" aria-label="Therapist dashboard"><Heart size={18} fill="currentColor"/><span>+</span></Link>
    <nav className="side-nav" aria-label="Therapist navigation">
      {items.map(([Icon, label, href]) => {
        const [destination, section] = href.split("#");
        const selected = destination === "/messages" ? pathname === "/messages" || pathname.startsWith("/consultation") : destination === "/settings" ? pathname === "/settings" : destination === "/therapist/profile" ? pathname === destination : destination === "/therapist" ? pathname === destination && (section ? hash === section : !hash) : false;
        return <Link key={href} href={href} className={`side-link ${selected ? "selected" : ""}`} title={label} aria-label={label} aria-current={selected ? "page" : undefined}><Icon size={17}/></Link>;
      })}
    </nav>
    <div className="side-bottom"><Link className="side-link" href="/help" title="Help" aria-label="Help"><CircleHelp size={17}/></Link><form action={signOut}><button className="side-link" type="submit" title="Sign out" aria-label="Sign out"><LogOut size={17}/></button></form></div>
  </aside>;
}
