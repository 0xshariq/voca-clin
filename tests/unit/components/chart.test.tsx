import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { type ChartConfig, ChartContainer } from "@/components/ui/chart";

const chartConfig = {
  "2024": { color: "color(display-p3 1 0 0)" },
  accessible: { color: "oklab(0.5 0.1 0.1)" },
  injected: { color: 'red; } [data-chart="x"] { color: blue' },
} satisfies ChartConfig;

describe("ChartContainer styles", () => {
  it("keeps safe numeric keys and modern color functions while rejecting injected CSS", () => {
    const markup = renderToStaticMarkup(
      <ChartContainer config={chartConfig}>
        <div />
      </ChartContainer>,
    );

    expect(markup).toContain("--color-2024: color(display-p3 1 0 0);");
    expect(markup).toContain("--color-accessible: oklab(0.5 0.1 0.1);");
    expect(markup).not.toContain("--color-injected:");
  });

  it("keeps generated chart selectors unique for normalized explicit IDs", () => {
    const markup = renderToStaticMarkup(
      <>
        <ChartContainer config={chartConfig} id="clinical chart">
          <div />
        </ChartContainer>
        <ChartContainer config={chartConfig} id="clinical?chart">
          <div />
        </ChartContainer>
      </>,
    );
    const identifiers = Array.from(
      markup.matchAll(/<div[^>]*data-chart="([^"]+)"/g),
      (match) => match[1],
    );

    expect(identifiers).toHaveLength(2);
    expect(new Set(identifiers).size).toBe(2);
  });
});
