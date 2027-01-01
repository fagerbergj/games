import { render, screen } from "@testing-library/react";
import BankrollTray from "../components/bankroll-tray";

describe("BankrollTray available funds", () => {
  test("at rest it shows the settled bankroll with no reserved label", () => {
    render(<BankrollTray bankroll={500} />);
    expect(screen.getByTestId("bankroll-amount")).toHaveTextContent("$500");
    expect(screen.queryByText(/·/)).not.toBeInTheDocument();
  });

  test("a committed bet shows available funds and the reserved bet", () => {
    render(<BankrollTray bankroll={500} committed={55} />);
    expect(screen.getByTestId("bankroll-amount")).toHaveTextContent("$445");
    expect(screen.getByText(/· \$55 bet/)).toBeInTheDocument();
  });

  test("a staged-only wager shows available funds and the staged amount", () => {
    render(<BankrollTray bankroll={500} staged={55} />);
    expect(screen.getByTestId("bankroll-amount")).toHaveTextContent("$445");
    expect(screen.getByText(/· \$55 staged/)).toBeInTheDocument();
  });

  test("the representative chip follows available funds, not the settled total", () => {
    render(<BankrollTray bankroll={500} committed={55} />);
    expect(screen.getByText("$100")).toBeInTheDocument();
    expect(screen.queryByText("$500")).not.toBeInTheDocument();
  });

  test("available funds never go below zero", () => {
    render(<BankrollTray bankroll={50} committed={55} />);
    expect(screen.getByTestId("bankroll-amount")).toHaveTextContent("$0");
  });
});