declare module 'plotly.js-basic-dist-min' {
  export type Data = Record<string, unknown>;
  export type Layout = Record<string, unknown>;
  export type Config = Record<string, unknown>;

  export function newPlot(
    root: HTMLElement | string,
    data: Data[],
    layout?: Partial<Layout>,
    config?: Partial<Config>
  ): Promise<HTMLElement>;

  export function purge(root: HTMLElement | string): void;
}
