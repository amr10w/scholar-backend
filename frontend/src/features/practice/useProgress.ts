"use client";

import { useSyncExternalStore } from "react";

// Solved questions live in this browser only (no account needed). One key per bank,
// shared by the list page and the question page through a tiny external store.
// The SystemVerilog key predates multi-bank support; the format keeps it, so progress survives.

const keyOf = (bank: string) => `nexus:practice:${bank}:solved`;
const EMPTY: ReadonlySet<number> = new Set();
const listeners = new Set<() => void>();
const cache = new Map<string, ReadonlySet<number>>();

function read(bank: string): ReadonlySet<number> {
  const hit = cache.get(bank);
  if (hit) return hit;
  let ids: ReadonlySet<number>;
  try {
    const raw = JSON.parse(localStorage.getItem(keyOf(bank)) ?? "[]");
    ids = new Set(Array.isArray(raw) ? raw.filter(Number.isInteger) : []);
  } catch {
    ids = new Set();
  }
  cache.set(bank, ids);
  return ids;
}

function write(bank: string, next: Set<number>) {
  cache.set(bank, next);
  try {
    localStorage.setItem(keyOf(bank), JSON.stringify([...next]));
  } catch {
    // Private mode / storage blocked: progress just won't persist.
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    const bank = e.key?.match(/^nexus:practice:(.+):solved$/)?.[1];
    if (bank) {
      cache.delete(bank);
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function toggleSolved(bank: string, id: number) {
  const next = new Set(read(bank));
  if (next.has(id)) next.delete(id);
  else next.add(id);
  write(bank, next);
}

export function resetSolved(bank: string) {
  write(bank, new Set());
}

export default function useSolved(bank: string): ReadonlySet<number> {
  return useSyncExternalStore(subscribe, () => read(bank), () => EMPTY);
}
