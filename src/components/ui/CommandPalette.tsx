import React, { useEffect, useState } from "react";
import { Command } from "cmdk";
import { useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  BookOpen,
  Users,
  ClipboardCheck,
  MessageSquare,
  Calendar,
  CalendarCheck,
  Award,
  Search,
  ExternalLink,
  Sun,
  Moon,
} from "lucide-react";
import { useTheme } from "../../context/ThemeContext";

const commands = [
  { label: "Dashboard", path: "/admin", icon: LayoutDashboard, group: "Navigation" },
  { label: "Courses & Curriculum", path: "/admin/courses", icon: BookOpen, group: "Navigation" },
  { label: "Students Directory", path: "/admin/students", icon: Users, group: "Navigation" },
  { label: "Submissions Review Queue", path: "/admin/submissions?status=NOT_REVIEWED", icon: ClipboardCheck, group: "Navigation" },
  { label: "Student Doubts", path: "/admin/doubts", icon: MessageSquare, group: "Navigation" },
  { label: "Calendar & Schedule", path: "/admin/calendar", icon: Calendar, group: "Operations" },
  { label: "Live Attendance", path: "/admin/attendance", icon: CalendarCheck, group: "Operations" },
  { label: "Certificates & QR Codes", path: "/admin/certificates", icon: Award, group: "Operations" },
  { label: "Open Student App", path: "/enrolled", icon: ExternalLink, group: "Shortcuts" },
];

export default function CommandPalette({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const [search, setSearch] = useState("");

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        onOpenChange(!open);
      } else if (e.key === "Escape" && open) {
        onOpenChange(false);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, [open, onOpenChange]);

  if (!open) return null;

  const run = (path: string) => {
    onOpenChange(false);
    setSearch("");
    navigate(path);
  };

  const groups = Array.from(new Set(commands.map((c) => c.group)));

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center bg-zinc-950/50 backdrop-blur-[3px] pt-[14vh] px-4"
      onClick={() => onOpenChange(false)}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111113] shadow-2xl shadow-zinc-950/30"
        onClick={(e) => e.stopPropagation()}
      >
        <Command label="Command Menu" className="w-full">
          <div className="flex items-center gap-2.5 border-b border-zinc-200/80 dark:border-zinc-800 px-4">
            <Search className="h-4 w-4 text-zinc-400 shrink-0" />
            <Command.Input
              value={search}
              onValueChange={setSearch}
              placeholder="Jump to a page or run an action..."
              autoFocus
              className="w-full bg-transparent py-3.5 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 border-0 shadow-none focus:outline-none focus:ring-0"
              style={{ boxShadow: "none", border: "none" }}
            />
            <kbd className="hidden sm:inline-flex items-center rounded-md border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 px-1.5 py-0.5 text-[10px] font-medium text-zinc-500">
              ESC
            </kbd>
          </div>

          <Command.List className="max-h-[320px] overflow-y-auto p-2">
            <Command.Empty className="py-10 text-center text-xs text-zinc-500">
              No matching commands found.
            </Command.Empty>

            {groups.map((group) => (
              <Command.Group
                key={group}
                heading={group}
                className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-zinc-400"
              >
                {commands
                  .filter((c) => c.group === group)
                  .map((item) => {
                    const Icon = item.icon;
                    return (
                      <Command.Item
                        key={item.path}
                        value={`${item.label} ${item.group}`}
                        onSelect={() => run(item.path)}
                        className="flex items-center gap-3 rounded-lg px-2.5 py-2 text-[13px] font-medium text-zinc-700 dark:text-zinc-300 cursor-pointer aria-selected:bg-indigo-50 aria-selected:text-indigo-700 dark:aria-selected:bg-indigo-500/15 dark:aria-selected:text-indigo-300 transition-colors"
                      >
                        <Icon className="h-4 w-4 shrink-0 opacity-80" />
                        <span>{item.label}</span>
                      </Command.Item>
                    );
                  })}
              </Command.Group>
            ))}

            <Command.Group
              heading="Preferences"
              className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-zinc-400"
            >
              <Command.Item
                value="toggle theme dark light mode"
                onSelect={() => {
                  toggleTheme();
                  onOpenChange(false);
                }}
                className="flex items-center gap-3 rounded-lg px-2.5 py-2 text-[13px] font-medium text-zinc-700 dark:text-zinc-300 cursor-pointer aria-selected:bg-indigo-50 aria-selected:text-indigo-700 dark:aria-selected:bg-indigo-500/15 dark:aria-selected:text-indigo-300 transition-colors"
              >
                {theme === "dark" ? (
                  <Sun className="h-4 w-4 shrink-0 opacity-80" />
                ) : (
                  <Moon className="h-4 w-4 shrink-0 opacity-80" />
                )}
                <span>Switch to {theme === "dark" ? "Light" : "Dark"} mode</span>
              </Command.Item>
            </Command.Group>
          </Command.List>
        </Command>
      </div>
    </div>
  );
}
