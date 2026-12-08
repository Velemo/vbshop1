import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Settings from "@/pages/Settings";

const { signOut } = vi.hoisted(() => ({ signOut: vi.fn() }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ isAdmin: false, session: { user: { email: "teste@example.com" } }, signOut }) }));
vi.mock("@/contexts/SettingsContext", () => ({ useSettings: () => ({ mode: "normal", setMode: vi.fn(), theme: "light", setTheme: vi.fn(), snow: false, setSnow: vi.fn() }) }));
vi.mock("@/components/ContactForm", () => ({ default: () => null }));

describe("Confirmação de saída", () => {
  beforeEach(() => { signOut.mockReset(); signOut.mockResolvedValue(undefined); });
  afterEach(cleanup);
  const open = () => {
    render(<MemoryRouter><Settings /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: /Sair da conta/ }));
  };
  it("abrir e cancelar não termina a sessão", async () => {
    open();
    expect(signOut).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar", exact: true }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(signOut).not.toHaveBeenCalled();
  });
  it("só termina a sessão depois da confirmação", async () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: "Sim, sair", exact: true }));
    await waitFor(() => expect(signOut).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  });
  it("mantém a confirmação aberta se falhar a saída", async () => {
    signOut.mockRejectedValue(new Error("Falha de ligação"));
    open();
    fireEvent.click(screen.getByRole("button", { name: "Sim, sair", exact: true }));
    await waitFor(() => expect(signOut).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByRole("button", { name: "Sim, sair", exact: true })).toBeEnabled());
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
  });
});