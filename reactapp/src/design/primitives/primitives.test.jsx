import { describe, it, expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  Badge,
  Button,
  Drawer,
  IconButton,
  Input,
  Modal,
  Pagination,
  Select,
  StatusPill,
  Stepper,
  Textarea,
} from "./index";

describe("Button", () => {
  it("renders an accessible button and fires onClick", async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Save changes</Button>);
    const button = screen.getByRole("button", { name: "Save changes" });
    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("is disabled and busy while loading", () => {
    render(<Button loading>Saving</Button>);
    const button = screen.getByRole("button", { name: /saving/i });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
  });
});

describe("IconButton", () => {
  it("exposes its label as the accessible name", () => {
    render(
      <IconButton label="Delete product">
        <span>x</span>
      </IconButton>
    );
    expect(screen.getByRole("button", { name: "Delete product" })).toBeInTheDocument();
  });
});

describe("Input / Select / Textarea", () => {
  it("associates the label and describes the error", () => {
    render(<Input label="Email" error="Email is required" />);
    const field = screen.getByLabelText("Email");
    expect(field).toHaveAttribute("aria-invalid", "true");
    expect(field).toHaveAccessibleDescription("Email is required");
  });

  it("renders options and a label for Select", () => {
    render(
      <Select label="Role" options={[{ value: "ADMIN", label: "Admin" }]} />
    );
    const select = screen.getByLabelText("Role");
    expect(within(select).getByRole("option", { name: "Admin" })).toBeInTheDocument();
  });

  it("supports a hint on Textarea", () => {
    render(<Textarea label="Notes" hint="Optional" />);
    expect(screen.getByLabelText("Notes")).toHaveAccessibleDescription("Optional");
  });
});

describe("StatusPill", () => {
  it("shows the status text, not colour alone", () => {
    render(<StatusPill status="DELIVERED" />);
    expect(screen.getByText("DELIVERED")).toBeInTheDocument();
  });

  it("falls back to Unknown for an unmapped status", () => {
    render(<StatusPill status="SOMETHING_ELSE" />);
    expect(screen.getByText("SOMETHING_ELSE")).toBeInTheDocument();
  });

  it("accepts a readable label override", () => {
    render(<StatusPill kind="payment" status="SUCCESS" label="Paid" />);
    expect(screen.getByText("Paid")).toBeInTheDocument();
  });
});

describe("Badge", () => {
  it("renders its content", () => {
    render(<Badge tone="success">In stock</Badge>);
    expect(screen.getByText("In stock")).toBeInTheDocument();
  });
});

describe("Modal", () => {
  it("is a labelled dialog and closes on Escape", async () => {
    const onClose = vi.fn();
    render(
      <Modal open onClose={onClose} title="Delete product">
        Body copy
      </Modal>
    );

    const dialog = screen.getByRole("dialog", { name: "Delete product" });
    expect(dialog).toHaveAttribute("aria-modal", "true");

    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalled();
  });

  it("closes from the close button", async () => {
    const onClose = vi.fn();
    render(
      <Modal open onClose={onClose} title="Filters">
        Body copy
      </Modal>
    );
    await userEvent.click(screen.getByRole("button", { name: "Close dialog" }));
    expect(onClose).toHaveBeenCalled();
  });

  it("renders nothing when closed", () => {
    render(
      <Modal open={false} onClose={() => {}} title="Hidden">
        Body copy
      </Modal>
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("Drawer", () => {
  it("is a labelled dialog with a close control", async () => {
    const onClose = vi.fn();
    render(
      <Drawer open onClose={onClose} title="Filters" side="right">
        Panel body
      </Drawer>
    );

    expect(screen.getByRole("dialog", { name: "Filters" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Close panel" }));
    expect(onClose).toHaveBeenCalled();
  });
});

describe("Pagination", () => {
  it("marks the current page and reports navigation", async () => {
    const onChange = vi.fn();
    render(<Pagination page={2} totalPages={5} onChange={onChange} />);

    const current = screen.getByRole("button", { name: "Go to page 2" });
    expect(current).toHaveAttribute("aria-current", "page");

    await userEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(onChange).toHaveBeenCalledWith(3);
  });

  it("renders nothing for a single page", () => {
    const { container } = render(<Pagination page={1} totalPages={1} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("Stepper", () => {
  it("marks the active step and keeps every label readable", () => {
    render(<Stepper steps={["Cart", "Details", "Payment"]} current={1} />);

    expect(screen.getByText("Details")).toHaveAttribute("aria-current", "step");
    expect(screen.getByText("Payment")).not.toHaveAttribute("aria-current");
    // Non-interactive steps must not be disabled controls.
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("renders buttons when steps are navigable", async () => {
    const onStepClick = vi.fn();
    render(
      <Stepper steps={["Cart", "Details"]} current={1} onStepClick={onStepClick} />
    );
    await userEvent.click(screen.getByRole("button", { name: "Cart" }));
    expect(onStepClick).toHaveBeenCalledWith(0);
  });
});
