import { Users } from "lucide-react";
import { describe, expect, it } from "vitest";
import { PageTitle } from "./PageTitle";

describe("PageTitle", () => {
  it("renders a heading with a decorative navigation icon and preserves custom classes", () => {
    const title = PageTitle({ icon: Users, className: "text-ink", children: "Dipendenti" });
    const [icon, label] = title.props.children;

    expect(title.type).toBe("h1");
    expect(title.props.className).toContain("text-ink");
    expect(icon.props.className).toContain("h-6 w-6");
    expect(icon.props["aria-hidden"]).toBe("true");
    expect(label.props.children).toBe("Dipendenti");
  });
});
