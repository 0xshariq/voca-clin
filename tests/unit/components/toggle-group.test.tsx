import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

describe("ToggleGroup", () => {
  it("passes vertical orientation and merges stateful caller styles with spacing", () => {
    const markup = renderToStaticMarkup(
      <ToggleGroup
        aria-label="Text alignment"
        orientation="vertical"
        spacing={4}
        style={(state) => ({
          color: state.orientation === "vertical" ? "red" : "blue",
        })}
      >
        <ToggleGroupItem value="left">Left</ToggleGroupItem>
      </ToggleGroup>,
    );

    expect(markup).toContain('data-orientation="vertical"');
    expect(markup).toContain("color:red;--gap:4");
    expect(markup).toContain("data-[orientation=vertical]:flex-col");
  });
});
